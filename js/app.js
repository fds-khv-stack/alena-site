const header = document.querySelector('.site-header');
const progress = document.querySelector('.progress');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 820px)');

function updateScroll() {
  const available = document.documentElement.scrollHeight - innerHeight;
  const fraction = available > 0 ? Math.min(1, Math.max(0, scrollY / available)) : 0;
  header.classList.toggle('scrolled', scrollY > 40);
  progress.style.setProperty('--progress', fraction);
}

const burger = document.querySelector('.burger');
const menu = document.getElementById('menu');
const reelDialog = document.getElementById('reel-dialog');
const reelTitle = document.getElementById('reel-title');
const video = reelDialog.querySelector('video');
const reelStatus = reelDialog.querySelector('.reel-status');
const triggers = new WeakMap();

function openDialog(dialog, trigger) {
  dialog.returnValue = '';
  triggers.set(dialog, trigger);
  dialog.showModal();
  if (dialog === menu) burger.setAttribute('aria-expanded', 'true');
}

burger.addEventListener('click', () => openDialog(menu, burger));
mobile.addEventListener('change', ({ matches }) => {
  if (!matches && menu.open) menu.close();
});

document.querySelectorAll('[data-dialog]').forEach((trigger) => {
  const dialog = document.getElementById(trigger.dataset.dialog);
  trigger.addEventListener('click', () => openDialog(dialog, trigger));
});

document.querySelectorAll('[data-reel]').forEach((trigger) => {
  trigger.addEventListener('click', () => {
    const reel = trigger.dataset.reel;
    reelTitle.textContent = document.querySelector(`.reel-button[data-reel="${reel}"]`)
      .closest('article').querySelector('h3').textContent;
    video.hidden = false;
    reelStatus.hidden = true;
    openDialog(reelDialog, trigger);
    video.src = `assets/reel-${reel}.mp4`;
  });
});

video.addEventListener('error', () => {
  if (!reelDialog.open || !video.hasAttribute('src')) return;
  if (document.activeElement === video) reelDialog.querySelector('[data-close]').focus();
  video.hidden = true;
  reelStatus.hidden = false;
});

document.querySelectorAll('dialog').forEach((dialog) => {
  let backdropPress = false;

  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      dialog.close('anchor');
      const target = document.querySelector(link.hash);
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  });
  dialog.addEventListener('pointerdown', (event) => {
    backdropPress = event.target === dialog;
  });
  dialog.addEventListener('click', (event) => {
    if (backdropPress && event.target === dialog) dialog.close();
    backdropPress = false;
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.querySelectorAll('button, a[href], video[controls]')]
      .filter((element) => !element.hidden);
    const first = controls[0];
    const last = controls.at(-1);
    // Native video controls manage their own keyboard navigation.
    if (!last || last === video) return;
    const boundary = event.shiftKey ? first : last;
    if (document.activeElement === boundary) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (dialog === menu) burger.setAttribute('aria-expanded', 'false');
    if (dialog === reelDialog) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }

    const trigger = triggers.get(dialog);
    if (dialog.returnValue !== 'anchor') {
      const fallback = header.querySelector('.wordmark');
      (trigger?.getClientRects().length ? trigger : fallback).focus({ preventScroll: true });
    }
  });
});

const blocks = document.querySelectorAll('[data-reveal]');
let observer;
const counts = new Map();

function animateCount(counter) {
  counts.set(counter, performance.now());
  requestFrame();
}

function updateMotion() {
  observer?.disconnect();
  blocks.forEach((block) => block.classList.remove('pending'));
  if (motion.matches || !('IntersectionObserver' in window)) return;

  observer = new IntersectionObserver((entries) => {
    if (motion.matches) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const block = entry.target;
      observer.unobserve(block);
      block.classList.remove('pending');
      block.dataset.seen = '';
      block.querySelectorAll('[data-count]').forEach(animateCount);
    }
  }, { threshold: .12 });

  for (const block of blocks) {
    if (block.hasAttribute('data-seen')) continue;
    if (block.getBoundingClientRect().top > innerHeight) block.classList.add('pending');
    observer.observe(block);
  }
}

if ('IntersectionObserver' in window) {
  const mediaObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.removeAttribute('data-media-wait');
      mediaObserver.unobserve(entry.target);
    }
  }, { rootMargin: '320px' });

  document.querySelectorAll('.case .media, .reel .media').forEach((frame) => {
    frame.setAttribute('data-media-wait', '');
    mediaObserver.observe(frame);
  });
}

const root = document.documentElement;
const hero = document.querySelector('.hero');
const heroMedia = hero.querySelector('.media');
const band = document.querySelector('.band');
const bandMedia = band.querySelector('.band-media');
const marquee = document.querySelector('.marquee-track');
const visible = new Set();
const finePointer = matchMedia('(min-width: 361px) and (hover: hover) and (pointer: fine)');
const cursor = ['dot', 'ring'].map((part) => {
  const element = document.createElement('span');
  element.className = `motion-cursor motion-cursor-${part}`;
  element.setAttribute('aria-hidden', 'true');
  document.body.append(element);
  return element;
});

for (const button of document.querySelectorAll('.case .text-link')) {
  const arrow = document.createElement('span');
  arrow.className = 'case-arrow';
  arrow.textContent = '↗';
  button.firstChild.textContent = button.firstChild.textContent.slice(0, -1);
  button.append(arrow);
}

let frame = null;
let scrollDirty = true;
let scrollActive = false;
let scrollTimer;
let pointer;
let ring;
let magnet;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function requestFrame() {
  if (frame === null && !document.hidden) frame = requestAnimationFrame(updateFrame);
}

function setMarqueeSpeed(fast) {
  if (marquee.classList.contains('marquee-track--fast') === fast) return;
  const animation = marquee.getAnimations().find((item) => item.animationName === 'marquee');
  const progress = animation?.effect.getComputedTiming().progress;
  marquee.classList.toggle('marquee-track--fast', fast);
  if (progress != null) {
    // Keep the track at the same point in its cycle when its duration changes.
    const updated = marquee.getAnimations().find((item) => item.animationName === 'marquee');
    if (updated) updated.currentTime = progress * (fast ? 24000 : 48000);
  }
}

function syncMarquee() {
  marquee.classList.toggle('in-view', !document.hidden && visible.has(marquee));
}

if ('IntersectionObserver' in window) {
  const viewportObserver = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    syncMarquee();
    markScroll();
  });
  [hero, band, marquee].forEach((element) => viewportObserver.observe(element));
} else {
  marquee.classList.add('in-view');
  visible.add(marquee);
}

function markScroll(event) {
  scrollDirty = true;
  if (event?.type === 'scroll' && !motion.matches) {
    scrollActive = true;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      scrollActive = false;
      markScroll();
    }, 400);
  }
  requestFrame();
}

function resetMagnet() {
  if (!magnet) return;
  magnet.classList.remove('is-magnetized');
  magnet.style.removeProperty('--magnet-x');
  magnet.style.removeProperty('--magnet-y');
  magnet = null;
}

function hideCursor() {
  pointer = ring = null;
  document.body.classList.remove('has-motion-cursor', 'cursor-over-target');
  resetMagnet();
}

function updateCursor() {
  const { x, y } = pointer;
  const target = document.elementFromPoint(x, y);
  if (!target || target.closest('input, textarea, select, dialog')) {
    hideCursor();
    return false;
  }
  ring ??= { x, y };
  ring.x += (x - ring.x) * .16;
  ring.y += (y - ring.y) * .16;
  cursor[0].style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  cursor[1].style.transform = `translate(${ring.x}px, ${ring.y}px) translate(-50%, -50%)`;
  document.body.classList.add('has-motion-cursor');
  document.body.classList.toggle('cursor-over-target', !!target.closest('a, button, summary, .media'));

  const button = target.closest('.hero .actions .button');
  if (button !== magnet) resetMagnet();
  if (button) {
    const rect = button.getBoundingClientRect();
    const { m41, m42 } = new DOMMatrixReadOnly(getComputedStyle(button).transform);
    const xOffset = clamp((x - rect.left + m41 - rect.width / 2) * .25, -5, 5);
    const yOffset = clamp((y - rect.top + m42 - rect.height / 2) * .25, -5, 5);
    magnet = button;
    button.classList.add('is-magnetized');
    button.style.setProperty('--magnet-x', `${xOffset}px`);
    button.style.setProperty('--magnet-y', `${yOffset}px`);
  }

  return Math.hypot(x - ring.x, y - ring.y) > .1;
}

function updateFrame(now) {
  frame = null;
  if (document.hidden) return;
  if (scrollDirty) {
    scrollDirty = false;
    updateScroll();
    setMarqueeSpeed(!motion.matches && scrollActive && visible.has(marquee));
    if (!motion.matches && visible.has(hero)) {
      const { top, height } = hero.getBoundingClientRect();
      heroMedia.style.setProperty('--parallax', `${-40 * clamp(-top / height, 0, 1)}px`);
    }
    if (bandMedia && !motion.matches && visible.has(band)) {
      const { top, height } = band.getBoundingClientRect();
      const position = (innerHeight - 2 * top - height) / (innerHeight + height);
      bandMedia.style.setProperty('--parallax', `${6 * clamp(position, -1, 1)}%`);
    }
  }
  for (const [counter, started] of counts) {
    const { top, bottom } = counter.getBoundingClientRect();
    const fraction = top >= innerHeight || bottom <= 0 ? 1 : Math.min(1, (now - started) / 600);
    const value = String(Math.floor(Number(counter.dataset.count) * fraction));
    if (counter.textContent !== value) counter.textContent = value;
    if (fraction === 1) counts.delete(counter);
  }
  const cursorMoving = pointer && updateCursor();
  if (counts.size || cursorMoving) requestFrame();
}

addEventListener('scroll', markScroll, { passive: true });
addEventListener('resize', markScroll);
addEventListener('pageshow', markScroll);
addEventListener('pointermove', (event) => {
  if (!finePointer.matches || motion.matches || event.pointerType !== 'mouse') return;
  pointer = { x: event.clientX, y: event.clientY };
  requestFrame();
}, { passive: true });
document.documentElement.addEventListener('pointerleave', hideCursor);
addEventListener('blur', hideCursor);
finePointer.addEventListener('change', hideCursor);
document.addEventListener('visibilitychange', () => {
  syncMarquee();
  if (document.hidden) {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    hideCursor();
  } else {
    markScroll();
  }
});

function finishIntro() {
  root.classList.add('is-ready');
  // Restore normal overflow once the headline and figure have settled.
  setTimeout(() => root.classList.remove('intro-active'), 1650);
}

motion.addEventListener('change', () => {
  hideCursor();
  root.classList.remove('intro-active');
  for (const counter of counts.keys()) counter.textContent = counter.dataset.count;
  counts.clear();
  updateMotion();
  markScroll();
});

updateScroll();
updateMotion();
if (!motion.matches && scrollY === 0) {
  root.classList.add('intro-active');
  // Commit the starting styles even when the load event has already fired.
  getComputedStyle(heroMedia).clipPath;
  const loaded = document.readyState === 'complete' ? Promise.resolve() :
    new Promise((resolve) => addEventListener('load', resolve, { once: true }));
  Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, 600))]).then(finishIntro);
} else {
  root.classList.add('is-ready');
}
