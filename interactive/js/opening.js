// The opening: idle arch → tap → the diya lights (V1, with the shared score) → names → lit loop (V2).
// After that, scrolling pushes the camera into the glowing arch (handled in motion.js).
import { sound } from './sound.js';
import { petalBurst } from './fx.js';

const NAMES_AT = 6.1; // seconds into V1: the Ganesha relief begins to glow
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const imageReady = (img) => (img.complete && img.naturalWidth ? Promise.resolve()
  : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }));
const videoReady = (v) => (v.readyState >= 3 ? Promise.resolve()
  : new Promise((r) => { v.addEventListener('canplay', r, { once: true }); v.addEventListener('error', r, { once: true }); }));

export function initOpening({ onUnlock, onOpen } = {}) {
  const $ = (s) => document.querySelector(s);
  const body = document.body;
  const stage = $('#openingStage');
  const frame = $('#openingFrame');
  const unlitImg = $('.opening__img--unlit');
  const litImg = $('.opening__img--lit');
  const v0 = $('#v0'), v1 = $('#v1'), v2 = $('#v2');
  const tap = $('#tap');
  const soundBtn = $('#soundBtn');
  const loader = $('#loader');

  // Place the text inside the arch opening, measured on the artwork (1080×1910):
  // the opening runs 16.5–82.5% across; text sits between the arch apex (~29%) and the diya glow (~77%).
  const IMG_W = 1080, IMG_H = 1910;
  const GATE = { x1: 17.5, x2: 81.5, y1: 30, y2: 76.5, diyaX: 50, diyaY: 87 };
  function layoutGate() {
    const fw = frame.clientWidth, fh = frame.clientHeight;
    if (!fw || !fh) return;
    const s = Math.max(fw / IMG_W, fh / IMG_H);
    const rw = IMG_W * s, rh = IMG_H * s, ox = (fw - rw) / 2, oy = (fh - rh) / 2;
    const X = (p) => ox + (rw * p) / 100, Y = (p) => oy + (rh * p) / 100;
    const set = (k, v) => frame.style.setProperty(k, `${v.toFixed(1)}px`);
    set('--gx', X(GATE.x1)); set('--gy', Y(GATE.y1));
    set('--gw', X(GATE.x2) - X(GATE.x1)); set('--gh', Y(GATE.y2) - Y(GATE.y1));
    set('--dx', X(GATE.diyaX)); set('--dy', Y(GATE.diyaY));
  }
  layoutGate();
  addEventListener('resize', layoutGate);

  const deepLink = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // Some webviews restore the old offset after loading the embedded artwork.
  // Keep the diya reachable until the invitation actually unlocks.
  function keepArchVisible() {
    if (scrollY !== 0) scrollTo(0, 0);
  }
  keepArchVisible();
  addEventListener('scroll', keepArchVisible, { passive: true });
  const later = document.querySelectorAll('main > :not(#opening)');
  later.forEach(el => { el.inert = true; });

  let opened = false, lit = false, unlocked = false, flames = false;
  if (!deepLink) sound.prepare();

  Promise.race([
    Promise.all([imageReady(unlitImg), document.fonts ? document.fonts.ready : null, reduceMotion ? null : videoReady(v0)]),
    wait(4500),
  ]).then(() => {
    loader.classList.add('is-done');
    setTimeout(() => loader.remove(), 1300);
    if (!deepLink) showSoundButton();
    if (deepLink && !opened) {
      opened = true;
      sound.waitForTap();
      stage.classList.add('is-opening');
      showSoundButton();
      goLit(true);
    }
  });

  if (!reduceMotion) {
    v0.addEventListener('playing', () => v0.classList.add('is-on'), { once: true });
    v0.play().catch(() => {});
  } else { v0.removeAttribute('autoplay'); v0.pause(); }

  function open() {
    if (opened) return;
    opened = true;
    stage.classList.add('is-opening');
    tap.tabIndex = -1;
    tap.setAttribute('aria-hidden', 'true');
    showSoundButton();
    sound.light();
    if (reduceMotion) { goLit(false); return; }
    let started = false;
    v1.addEventListener('playing', () => { started = true; v1.classList.add('is-on'); setTimeout(() => { v0.pause(); v0.classList.remove('is-on'); }, 500); }, { once: true });
    v1.addEventListener('timeupdate', onV1Time);
    v1.addEventListener('ended', onV1End, { once: true });
    v1.addEventListener('error', () => goLit(false), { once: true });
    v1.play().catch(() => goLit(false));
    setTimeout(() => { if (!started) goLit(false); }, 4000);
  }
  function onV1Time() {
    if (!flames && v1.currentTime >= 2.25 && v1.currentTime < NAMES_AT) {
      flames = true;
      sound.flames();
    }
    if (v1.currentTime >= NAMES_AT) revealNames(false);
  }
  function onV1End() {
    v1.removeEventListener('timeupdate', onV1Time);
    revealNames(false);
    litImg.classList.add('is-on');
    v2.addEventListener('playing', () => v2.classList.add('is-on'), { once: true });
    v2.play().catch(() => {});
    setTimeout(() => v1.classList.remove('is-on'), 900);
  }
  function goLit(instant) {
    v1.removeEventListener('timeupdate', onV1Time);
    v1.pause(); v0.pause();
    litImg.classList.add('is-on');
    v0.classList.remove('is-on'); v1.classList.remove('is-on');
    if (!reduceMotion) { v2.addEventListener('playing', () => v2.classList.add('is-on'), { once: true }); v2.play().catch(() => {}); }
    revealNames(instant);
  }
  function revealNames(instant) {
    if (lit) return;
    lit = true;
    if (!instant && !reduceMotion) sound.names();
    stage.classList.add('is-lit');
    if (!instant) setTimeout(() => petalBurst({ shower: true, count: 18, kind: 'marigold' }), 500);
    setTimeout(unlock, instant ? 0 : 1900);
  }
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    removeEventListener('scroll', keepArchVisible);
    later.forEach(el => { el.inert = false; });
    body.classList.remove('is-locked');
    stage.classList.add('is-unlocked');
    if (onUnlock) onUnlock();
    if (deepLink) setTimeout(() => deepLink.scrollIntoView(), 50);
  }

  tap.addEventListener('click', (e) => { e.stopPropagation(); open(); });
  frame.addEventListener('click', () => { if (!opened) open(); });

  // the button under the names: one tap glides the camera through the arch to the photos (swiping works too)
  const openBtn = $('#openInvite');
  if (openBtn) openBtn.addEventListener('click', (e) => { e.stopPropagation(); sound.unlock(); if (onOpen) onOpen(); });

  // pause the lit loop once the opening has been left behind (saves battery)
  addEventListener('opening:leave', () => v2.pause());
  addEventListener('opening:back', () => { if (lit && !reduceMotion) v2.play().catch(() => {}); });

  function renderSound() {
    body.classList.toggle('has-sound', sound.enabled);
    soundBtn.classList.toggle('is-muted', !sound.enabled);
    soundBtn.setAttribute('aria-pressed', String(sound.enabled));
    soundBtn.setAttribute('aria-label', sound.enabled ? 'Mute sound' : 'Turn sound on');
  }
  function showSoundButton() { soundBtn.hidden = false; renderSound(); }
  soundBtn.addEventListener('click', () => {
    sound.toggle();
    renderSound();
  });
}
