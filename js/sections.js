import { playWithSound, sound } from './sound.js';
import { petalBurst, sparkBurst } from './fx.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const G = () => window.gsap;
const buzz = (pattern) => {
  if (!navigator.vibrate) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate(pattern); } catch { /* ignore */ }
};

// ---------- looping decorations (spinning rays, floating envelopes…) rest while their section is off screen ----------
export function initOffscreenPause() {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('is-offscreen', !e.isIntersecting);
  }, { rootMargin: '10% 0px' });
  $$('main > section, main > footer').forEach((s) => io.observe(s));
}

// ---------- videos load only when near, play only while visible ----------
export function initLazyVideos() {
  const load = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const v = e.target;
      v.src = v.dataset.src;
      v.removeAttribute('data-src');
      load.unobserve(v);
    }
  }, { rootMargin: '120% 0px' });
  const play = new IntersectionObserver((entries) => {
    for (const e of entries) { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }
  }, { threshold: .2 });
  $$('video[data-src]').forEach((v) => {
    v.addEventListener('playing', () => v.classList.add('is-playing'));
    load.observe(v);
    if (!('once' in v.dataset)) play.observe(v);
  });
}

// ---------- moments of treasure: a photo story in one simple arch ----------
// Each photo sits in the arch; its blurred twin tints the whole screen behind it.
// figure (slides up) > inner (slides down by the same amount) > img: together they make a wipe the GPU can do alone.
export function initStory(photos) {
  const stage = $('#storyStage'), bg = $('#storyBg');
  photos.forEach((p, i) => {
    const fig = document.createElement('figure');
    fig.className = 'story__photo';
    const inner = document.createElement('div');
    inner.className = 'story__inner';
    const img = new Image();
    img.src = p.src;
    img.alt = p.alt || `Preetika and Himanshu, photo ${i + 1}`;
    img.decoding = 'async';
    if (p.position) img.style.objectPosition = p.position;
    // decode ahead of time so a photo never stalls the scroll the first time it slides in
    if (img.decode) img.decode().catch(() => {});
    inner.append(img);
    fig.append(inner);
    stage.append(fig);
    const b = new Image();
    b.src = p.blur || p.src;
    b.alt = '';
    b.decoding = 'async';
    bg.append(b);
  });
  $('#storyTotal').textContent = String(photos.length).padStart(2, '0');
}

// ---------- a tiny Web Audio kit for the envelopes: a wax crack, a paper slide, a bell for each number, the chime ----------
// The audio context starts inside the first tap itself, so phones also allow the sounds that follow it.
const sfx = (() => {
  let ctx = null, chimeData = null, chimeBuf = null;
  const live = () => {
    if (!sound.enabled) return null;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch { return null; }
  };
  function noise(dur, { type = 'bandpass', freq = 1800, q = .8, gain = .4, attack = .003, curve = 3 } = {}) {
    const c = live();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, curve);
    const src = c.createBufferSource(), filter = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(gain, c.currentTime + attack);
    src.connect(filter).connect(g).connect(c.destination);
    src.start();
  }
  return {
    prime(url) { if (!chimeData) chimeData = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); },
    unlock() {
      const c = live();
      if (!c || !chimeData || chimeBuf) return;
      chimeData.then((ab) => { if (ab && !chimeBuf) c.decodeAudioData(ab.slice(0), (b) => { chimeBuf = b; }, () => {}); });
    },
    crack() { noise(.05, { freq: 2600, q: 1, gain: .4, curve: 4 }); setTimeout(() => noise(.12, { freq: 850, q: .7, gain: .18 }), 35); },
    slide() { noise(.6, { type: 'lowpass', freq: 1300, q: .3, gain: .07, attack: .2, curve: 1.4 }); },
    // a small bell: each number lands one note higher (G, B, D), so the three openings climb to the chime
    bell(step) {
      const c = live();
      if (!c) return;
      const f = [784, 988, 1175][step] || 1175, t = c.currentTime + .01;
      [[1, .2, 1.6], [2.76, .05, .7], [5.4, .02, .4]].forEach(([m, a, len]) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = f * m;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(a, t + .006);
        g.gain.exponentialRampToValueAtTime(.0001, t + len);
        o.connect(g).connect(c.destination);
        o.start(t); o.stop(t + len + .05);
      });
    },
    chime() {
      const c = live();
      if (!c || !chimeBuf) return false;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = chimeBuf; g.gain.value = .85;
      src.connect(g).connect(c.destination);
      src.start();
      return true;
    },
  };
})();

// ---------- a little secret: three wax-sealed envelopes, each holding one part of the date ----------
// The glowing envelope (with the "Tap" pointer over it) is the next one; any of them can be opened in any order.
// Tapping one cracks its seal, swings the flap open and lifts out a number card, which flies down into its slot
// on the Save the Date card. When all three are in, the card lights up and the numbers turn into words.
// Until then the page ends with this section: the rest of <main> is clipped away (its layout is untouched, so every
// scroll trigger stays measured), so nobody can scroll past; trying to scroll on makes the next envelope nudge.
// Guests who opened them before on this device, or who arrive by a link to a later section, are never held.
export function initSecret() {
  const sec = $('#secret');
  if (!sec) return;
  const main = sec.closest('main');
  const envs = $$('.env', sec), slots = $$('.slot', sec);
  const guide = $('#secretGuide'), guideText = $('#secretGuideText'), steps = $$('.guide__steps i', guide);
  const pointer = $('#envsPointer'), plaque = $('#plaque');
  const ink = $('#secretInk'), sub = $('#secretSub'), next = $('#secretNext'), live = $('#dateReveal');
  const KEY = 'ph-date-open';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SAY = ['Day: 31, a Sunday.', 'Month: 01, January.', 'Year: 2027.'];
  const GUIDE = ['Tap the glowing envelope', 'Lovely! Now the next one', 'And now the last one'];
  const opened = new Set(), landed = new Set();
  let state = 'sealed', failsafe = 0;

  let seen = false;
  try { seen = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked: treat as a first visit */ }
  const deep = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const deepBelow = Boolean(deep && !sec.contains(deep) && (sec.compareDocumentPosition(deep) & Node.DOCUMENT_POSITION_FOLLOWING));
  let gated = Boolean(main) && !seen && !deepBelow;
  const ac = new AbortController();
  const on = (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal: ac.signal });
  const nextIndex = () => envs.findIndex((e, i) => !opened.has(i));

  // ----- the gate: the page ends at the bottom of this section -----
  let ro = null;
  function fitGate() {
    if (gated) main.style.height = `${Math.ceil(sec.getBoundingClientRect().bottom - main.getBoundingClientRect().top)}px`;
  }
  function ungate() {
    if (!gated) return;
    gated = false;
    ac.abort();
    if (ro) ro.disconnect();
    main.classList.remove('is-gated');
    main.style.height = '';
  }
  if (gated) {
    main.classList.add('is-gated');
    fitGate();
    // anything above changing height (fonts, images, the pinned photo story) moves where the page must end
    ro = new ResizeObserver(fitGate);
    for (let el = main.firstElementChild; el; el = el.nextElementSibling) { ro.observe(el); if (el === sec) break; }
    on(window, 'load', fitGate);
    window.ScrollTrigger?.addEventListener('refresh', fitGate);

    // scrolling on at the end: the next envelope nudges, and the guide says what to do
    let last = 0, count = 0, touchY = null;
    const atEnd = () => scrollY + innerHeight >= document.documentElement.scrollHeight - 6;
    const tryNudge = () => { if (state === 'sealed' && atEnd()) nudge(); };
    function nudge() {
      const now = performance.now();
      if (now - last < 900) return;
      last = now;
      if (++count >= 2) guideText.textContent = 'Open all three to continue';
      buzz(12);
      const gsap = G(), i = nextIndex();
      if (!gsap || reduce || i < 0) return;
      const body = $('.env__body', envs[i]);
      gsap.timeline()
        .to(body, { rotate: -5, duration: .08, ease: 'power1.out' })
        .to(body, { rotate: 4, duration: .1, ease: 'power1.inOut' })
        .to(body, { rotate: -2, duration: .1, ease: 'power1.inOut' })
        .to(body, { rotate: 0, duration: .3, ease: 'power2.out' })
        .fromTo(guide, { scale: 1 }, { scale: 1.07, duration: .18, ease: 'power2.out', yoyo: true, repeat: 1 }, 0);
    }
    on(window, 'wheel', (e) => { if (e.deltaY > 0) tryNudge(); }, { passive: true });
    on(window, 'touchstart', (e) => { touchY = e.touches[0] ? e.touches[0].clientY : null; }, { passive: true });
    on(window, 'touchmove', (e) => {
      const y = e.touches[0] ? e.touches[0].clientY : null;
      if (touchY !== null && y !== null && touchY - y > 28) { touchY = null; tryNudge(); }
    }, { passive: true });
    on(window, 'keydown', (e) => { if (['ArrowDown', 'PageDown', 'End', ' '].includes(e.key) && (e.target === document.body || e.target === document.documentElement)) tryNudge(); });
  }

  // While the guest is still on their way down: fetch the chime, and decode every envelope picture now, so the
  // first frames of an opening never wait for a picture to be unpacked.
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    near.disconnect();
    sfx.prime('assets/audio/chime.m4a');
    $$('img', sec).forEach((im) => { if (im.decode) im.decode().catch(() => {}); });
  }, { rootMargin: '120% 0px' });
  near.observe(sec);

  // ----- which envelope glows, where the pointer sits, what the guide says -----
  function setActive() {
    const i = nextIndex();
    envs.forEach((e, k) => e.classList.toggle('is-active', k === i));
    if (i >= 0) pointer.style.setProperty('--i', i);
    pointer.classList.toggle('is-gone', i < 0);
    steps.forEach((s, k) => s.classList.toggle('is-done', k < opened.size));
    if (i >= 0) guideText.textContent = GUIDE[opened.size] || GUIDE[0];
  }
  setActive();

  // ----- an envelope gives a little under the thumb -----
  envs.forEach((env, i) => {
    const body = $('.env__body', env);
    const press = (down) => {
      const gsap = G();
      if (opened.has(i) || !gsap || reduce) return;
      gsap.to(body, { scale: down ? .95 : 1, duration: down ? .12 : .45, ease: down ? 'power2.out' : 'back.out(3)', overwrite: 'auto' });
    };
    env.addEventListener('pointerdown', () => press(true));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => env.addEventListener(t, () => press(false)));
    env.addEventListener('click', () => openEnv(i));
  });
  guide.addEventListener('click', () => { const i = nextIndex(); if (i >= 0) openEnv(i); });

  function openEnv(i) {
    if (opened.has(i) || state !== 'sealed') return;
    opened.add(i);
    const env = envs[i];
    env.disabled = true;
    env.classList.add('is-open');
    sfx.unlock();
    setActive();
    live.textContent = SAY[i];
    if (opened.size === 3) {
      state = 'finale';
      guide.disabled = true;
      failsafe = setTimeout(() => { reveal(); finish(); }, 9000); // whatever happens, the invitation is never held back
    }
    const gsap = G();
    if (!gsap || reduce) { place(i, true); return; }
    try { open(gsap, i); } catch (err) { console.error(err); place(i, true); }
  }

  // the card goes into its slot; without animation that is all there is to it
  function place(i, plain) {
    const card = $('.numcard', envs[i]), slot = slots[i];
    if (card) $('.slot__box', slot).append(card);
    slot.classList.add('is-filled');
    if (plain) { envs[i].classList.add('is-flat', 'is-done'); landed.add(i); if (landed.size === 3) { sec.classList.add('is-plain'); reveal(); finish(); } }
  }

  // one envelope: the seal cracks, the flap swings open, the card rises out and flies down into its slot
  function open(gsap, i) {
    const env = envs[i], body = $('.env__body', env), card = $('.numcard', body), slot = slots[i];
    const flap = $('.env__flap', body), shadow = $('.env__shadow', body), wax = $('.env__wax', body);
    const [halfA, halfB] = $$('.env__half', body), [shadeOut, shadeIn] = $$('.env__shade', flap);
    const sealBox = $('.env__seal', body).getBoundingClientRect();
    const rise = -body.offsetHeight * .53;
    gsap.killTweensOf(body);
    gsap.set(body, { rotate: 0, scale: 1 });
    gsap.set(flap, { transformPerspective: 500 }); // a fixed camera depth; tweening it from none would stretch the flap
    const tl = gsap.timeline();
    tl.to(wax, { scale: .84, duration: .1, ease: 'power2.in' })
      // 1 · the seal cracks in two and the halves tumble away
      .add(() => { sparkBurst(sealBox.left + sealBox.width / 2, sealBox.top + sealBox.height / 2, 18); sfx.crack(); buzz([14, 30, 10]); })
      .set(wax, { opacity: 0 })
      .set([halfA, halfB], { opacity: 1 })
      .to(halfA, { xPercent: -60, yPercent: 140, rotate: -48, duration: .85, ease: 'power2.in' }, '<')
      .to(halfB, { xPercent: 70, yPercent: 125, rotate: 56, duration: .85, ease: 'power2.in' }, '<')
      .to([halfA, halfB], { opacity: 0, duration: .3, ease: 'power1.in' }, '<.55')
      // 2 · the flap swings up towards us: its paper dims as it turns from the light, the liner brightens as it comes round
      .to(shadow, { opacity: 0, duration: .25 }, .12)
      .to(flap, { rotateX: 180, duration: .8, ease: 'power2.inOut' }, .14)
      .to(shadeOut, { opacity: .35, duration: .4, ease: 'power1.in' }, .14)
      .set(flap, { zIndex: 1 }, .54)
      .to(shadeIn, { opacity: 0, duration: .4, ease: 'power1.out' }, .54)
      // 3 · the card rises out of the pocket
      .add(() => sfx.slide(), .62)
      .to(card, { y: rise, scale: .86, duration: .7, ease: 'power3.out' }, .62)
      // 4 · …and flies down into its slot on the Save the Date card
      .add(() => fly(gsap, i, card, slot), 1.38);
    return tl;
  }

  function fly(gsap, i, card, slot) {
    const from = card.getBoundingClientRect();
    place(i, false);
    gsap.set(card, { clearProps: 'transform' });
    const to = card.getBoundingClientRect();
    const box = $('.slot__box', slot);
    gsap.timeline()
      .fromTo(card, {
        x: from.left + from.width / 2 - (to.left + to.width / 2),
        y: from.top + from.height / 2 - (to.top + to.height / 2),
        scale: from.width / to.width, rotate: i === 1 ? 0 : (i === 0 ? -6 : 6), transformOrigin: '50% 50%',
      }, { x: 0, y: 0, scale: 1, rotate: 0, duration: .72, ease: 'power3.inOut' })
      .add(() => land(gsap, i, box))
      .fromTo(box, { scaleY: .9, scaleX: 1.05 }, { scaleY: 1, scaleX: 1, duration: .5, ease: 'back.out(3)' })
      .add(() => gsap.set([card, box], { clearProps: 'transform' }));
    gsap.delayedCall(.5, () => envs[i].classList.add('is-done'));
  }

  function land(gsap, i, box) {
    const r = box.getBoundingClientRect();
    sparkBurst(r.left + r.width / 2, r.top + r.height / 2, 22);
    sfx.bell(landed.size);
    buzz([10, 30, 12]);
    landed.add(i);
    if (landed.size === 3) gsap.delayedCall(.6, () => finale(gsap)); // after the landing bounce has settled
  }

  // all three are in: the card lights up, the numbers turn into words, and the invitation carries on
  function finale(gsap) {
    if (state === 'open') return;
    const r = plaque.getBoundingClientRect();
    const boxes = $$('.slot__box', plaque), was = $$('.slot__was', plaque), now = $$('.slot__now', plaque);
    const hint = $('.plaque__hint', plaque), line = $('.plaque__line', plaque);
    gsap.timeline()
      .add(() => {
        if (!sfx.chime()) sfx.bell(2);
        petalBurst({ x: r.left + r.width / 2, y: r.top + r.height * .4, count: 46 });
        buzz([12, 40, 18, 40, 26]);
        finish();
      })
      .fromTo($('.plaque__glow', plaque), { opacity: 0 }, { opacity: 1, duration: .5, ease: 'power2.out' }, 0)
      .to($('.plaque__glow', plaque), { opacity: .4, duration: 1.6, ease: 'power1.inOut' }, .6)
      .to(boxes, { scale: 1.12, duration: .22, ease: 'power2.out', stagger: .13, yoyo: true, repeat: 1 }, .05)
      .add(() => boxes.forEach((b, k) => setTimeout(() => {
        const q = b.getBoundingClientRect();
        sparkBurst(q.left + q.width / 2, q.top + q.height / 2, 16);
      }, k * 130)), .05)
      .fromTo($('.plaque__sheen i', plaque), { xPercent: -110 }, { xPercent: 270, duration: 1.2, ease: 'power2.inOut' }, .2)
      .to(was, { opacity: 0, y: -10, duration: .35, ease: 'power1.in', stagger: .12 }, .35)
      .fromTo(now, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .6, ease: 'back.out(2)', stagger: .12 }, .5)
      .to(hint, { opacity: 0, duration: .3 }, .5)
      .fromTo(line, { opacity: 0, y: 14, scale: .94 }, { opacity: 1, y: 0, scale: 1, duration: 1, ease: 'power3.out' }, .75)
      .to(guide, { opacity: 0, duration: .4 }, 0)
      .to(ink, { opacity: 0, y: -8, duration: .3, ease: 'power1.in' }, .3)
      .add(retitle, .62)
      .fromTo(ink, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .9, ease: 'power3.out', immediateRender: false }, .62)
      .fromTo(sub, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .8, ease: 'power2.out', immediateRender: false }, .8)
      .add(reveal, 1.8)
      .to(next, { opacity: 1, duration: .8 }, 2);
  }

  function retitle() {
    ink.textContent = 'The secret is out';
    sub.textContent = 'We can’t wait to celebrate with you';
  }
  // the end state, also for the plain path and the failsafe (the classes keep it even if a tween never ran)
  function reveal() {
    sec.classList.add('is-revealed');
    slots.forEach((s, i) => { if (!s.classList.contains('is-filled')) place(i, false); });
    if (ink.textContent !== 'The secret is out') retitle();
  }
  function finish() {
    if (state === 'open') return;
    state = 'open';
    clearTimeout(failsafe);
    sec.classList.add('is-open');
    live.textContent = 'Our wedding date: Sunday, 31 January 2027, at Umaid Palace, Dausa.';
    try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
    ungate();
  }
}

// ---------- countdown to forever: a gold astrolabe ----------
// Builds the dial (ticks + stars), counts the days up when it first comes into view,
// sweeps the seconds ring and hand, and flips the hour/minute/second cards.
export function initCountdown(targetISO) {
  const NS = 'http://www.w3.org/2000/svg';
  const ticks = $('#astroTicks'), stars = $('#astroStars');
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, major = i % 5 === 0;
    const r1 = major ? 164 : 170, r2 = 179;
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', 200 + r1 * Math.sin(a)); l.setAttribute('y1', 200 - r1 * Math.cos(a));
    l.setAttribute('x2', 200 + r2 * Math.sin(a)); l.setAttribute('y2', 200 - r2 * Math.cos(a));
    if (major) l.setAttribute('class', 'major');
    ticks.append(l);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12, cx = 200 + 137 * Math.sin(a), cy = 200 - 137 * Math.cos(a), s = i % 3 === 0 ? 7 : 4.5;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M${cx} ${cy - s} L${cx + s * .32} ${cy - s * .32} L${cx + s} ${cy} L${cx + s * .32} ${cy + s * .32} L${cx} ${cy + s} L${cx - s * .32} ${cy + s * .32} L${cx - s} ${cy} L${cx - s * .32} ${cy - s * .32} Z`);
    stars.append(p);
  }

  const target = new Date(targetISO).getTime();
  const els = { d: $('#cdDays'), h: $('#cdHours'), m: $('#cdMins'), s: $('#cdSecs') };
  const note = $('#cdNote'), hand = $('#astroHand'), ring = $('#astroSec'), section = $('#countdown');
  let counted = false, handDeg = null, lastSec = null;

  // the cards flip only while the countdown is on screen; elsewhere the numbers just change quietly,
  // so the clock costs nothing while the guest is looking at other sections
  const flip = (el, v) => {
    if (el.textContent === v) return;
    el.textContent = v;
    const gsap = G();
    if (gsap && !section.classList.contains('is-offscreen')) gsap.fromTo(el, { rotateX: -90, opacity: 0, transformPerspective: 400 }, { rotateX: 0, opacity: 1, duration: .55, ease: 'back.out(1.8)' });
  };
  const parts = () => {
    let ms = Math.max(0, target - Date.now());
    const d = Math.floor(ms / 864e5); ms -= d * 864e5;
    const h = Math.floor(ms / 36e5); ms -= h * 36e5;
    const m = Math.floor(ms / 6e4); ms -= m * 6e4;
    return { d, h, m, s: Math.floor(ms / 1e3), done: target <= Date.now() };
  };
  function tick() {
    const t = parts();
    if (counted) els.d.textContent = String(t.d);
    flip(els.h, String(t.h).padStart(2, '0'));
    flip(els.m, String(t.m).padStart(2, '0'));
    flip(els.s, String(t.s).padStart(2, '0'));
    // seconds ring fills as the minute passes; the hand steps forward one tick each second
    ring.style.strokeDasharray = `${60 - t.s} 60`;
    if (lastSec === null) handDeg = (60 - t.s) * 6;
    else if (t.s !== lastSec) handDeg += 6;
    lastSec = t.s;
    hand.style.rotate = `${handDeg}deg`;
    if (t.done) note.textContent = Date.now() - target < 864e5 ? 'Today, our forever begins' : 'Happily ever after';
    return !t.done;
  }
  // the day count rolls up from zero the first time the astrolabe is seen
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const days = parts().d, gsap = G();
    if (!gsap) { counted = true; els.d.textContent = String(days); return; }
    const o = { v: 0 };
    gsap.to(o, { v: days, duration: 2.6, ease: 'power3.out', delay: .6, onUpdate: () => { const s = String(Math.round(o.v)); if (els.d.textContent !== s) els.d.textContent = s; }, onComplete: () => { counted = true; } });
  }, { threshold: .4 }).observe($('#astro'));
  els.d.textContent = '0';
  if (tick()) { const id = setInterval(() => { if (!tick()) clearInterval(id); }, 1000); }
}

// ---------- add to calendar ----------
const icsDate = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
// One link per event: Apple devices get an .ics file (opens Apple Calendar),
// everyone else (Android, Windows) goes to Google Calendar with the event filled in.
const isApple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
export function initCalendar(events) {
  $$('[data-cal]').forEach((a) => {
    const ev = events.find((x) => x.id === a.dataset.cal);
    if (!ev) return;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      if (!isApple()) {
        const q = new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates: `${icsDate(ev.start)}/${icsDate(ev.end)}`, details: ev.details, location: ev.location });
        window.open(`https://calendar.google.com/calendar/render?${q}`, '_blank', 'noopener');
        return;
      }
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Preetika & Himanshu//Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'BEGIN:VEVENT', `UID:${ev.id}-2027@preetika-himanshu`, `DTSTAMP:${icsDate(new Date().toISOString())}`,
        `DTSTART:${icsDate(ev.start)}`, `DTEND:${icsDate(ev.end)}`, `SUMMARY:${icsText(ev.title)}`,
        `LOCATION:${icsText(ev.location)}`, `DESCRIPTION:${icsText(ev.details)}`, 'END:VEVENT', 'END:VCALENDAR',
      ].join('\r\n');
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      const link = Object.assign(document.createElement('a'), { href: url, download: `${ev.id}.ics` });
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    });
  });
}

// ---------- venue ----------
export function initVenue(venue) {
  $('#mapsLink').href = venue.mapsUrl;
}

// ---------- two families: the flames unite once, when it comes into view ----------
export function initFamilies() {
  const v = $('#vFam');
  let played = false;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting || played) continue;
      played = true;
      io.disconnect();
      if (v.dataset.src) { v.src = v.dataset.src; v.removeAttribute('data-src'); }
      v.addEventListener('playing', () => v.classList.add('is-playing'), { once: true });
      playWithSound(v);
    }
  }, { threshold: .6 });
  io.observe(v);
  sound.onChange((on) => { v.muted = !on; });
}

// ---------- share ----------
export function initShare() {
  const btn = $('#shareBtn');
  const toast = $('#shareToast');
  btn.addEventListener('click', async () => {
    const data = { title: 'Preetika & Himanshu', text: 'Preetika & Himanshu are getting married. Light the diya to open the invitation.', url: location.href.split('#')[0] };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url);
      toast.textContent = 'Link copied. Share it with love.';
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      toast.textContent = data.url;
    }
  });
}
