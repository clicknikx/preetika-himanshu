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

// ---------- a little secret: tap the wax seal, the envelope opens ----------
// ---------- a tiny Web Audio kit for the envelope: a wax crack, a paper slide and the sparkle chime ----------
// The audio context starts inside the tap itself, so phones also allow the sounds that follow it.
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
      chimeData.then((ab) => { if (ab) c.decodeAudioData(ab.slice(0), (b) => { chimeBuf = b; }, () => {}); });
    },
    crack() { noise(.06, { freq: 2600, q: 1, gain: .5, curve: 4 }); setTimeout(() => noise(.14, { freq: 850, q: .7, gain: .22 }), 40); },
    slide() { noise(.8, { type: 'lowpass', freq: 1300, q: .3, gain: .08, attack: .3, curve: 1.4 }); },
    chime() {
      const c = live();
      if (!c || !chimeBuf) return false;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = chimeBuf; g.gain.value = .9;
      src.connect(g).connect(c.destination);
      src.start();
      return true;
    },
  };
})();

// ---------- a little secret: one wax-sealed envelope holds the date ----------
// Until the seal is broken the page ends with this section: the rest of <main> is clipped away (its layout is
// untouched, so every scroll trigger stays measured), so nobody can scroll past. Trying to scroll on makes the
// envelope nudge. Guests who opened it before on this device, or who arrive by a link to a later section, are
// never held. A tap cracks the seal, swings the flap open, slides the card out and lets the envelope fall away.
export function initSecret() {
  const sec = $('#secret');
  if (!sec) return;
  const main = sec.closest('main');
  const env = $('#envelope'), tap = $('#envTap'), hint = $('#secretHint'), hintText = $('#secretHintText');
  const flap = $('#envFlap'), card = $('#saveCard'), seal = $('#envSeal'), whole = $('.seal__whole', seal);
  const head = $('#secretHead'), ink = $('#secretInk'), sub = $('#secretSub'), next = $('#secretNext');
  const sparkle = $('#sparkle'), live = $('#dateReveal');
  const KEY = 'ph-date-open';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state = 'sealed', failsafe = 0;

  let seen = false;
  try { seen = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked: treat as a first visit */ }
  const deep = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const deepBelow = Boolean(deep && !sec.contains(deep) && (sec.compareDocumentPosition(deep) & Node.DOCUMENT_POSITION_FOLLOWING));
  let gated = Boolean(main) && !seen && !deepBelow;
  const ac = new AbortController();
  const on = (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal: ac.signal });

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

    // scrolling on at the end: the envelope nudges, and the hint says what to do
    let last = 0, count = 0, touchY = null;
    const atEnd = () => scrollY + innerHeight >= document.documentElement.scrollHeight - 6;
    const tryNudge = () => { if (state === 'sealed' && atEnd()) nudge(); };
    function nudge() {
      const now = performance.now();
      if (now - last < 900) return;
      last = now;
      if (++count === 2) hintText.textContent = 'Open the envelope to continue';
      buzz(12);
      const gsap = G();
      if (!gsap || reduce) return;
      gsap.timeline()
        .to(env, { rotate: -2.6, duration: .08, ease: 'power1.out' })
        .to(env, { rotate: 2.2, duration: .1, ease: 'power1.inOut' })
        .to(env, { rotate: -1.2, duration: .1, ease: 'power1.inOut' })
        .to(env, { rotate: 0, duration: .3, ease: 'power2.out' })
        .fromTo(hint, { scale: 1 }, { scale: 1.08, duration: .18, ease: 'power2.out', yoyo: true, repeat: 1 }, 0);
    }
    on(window, 'wheel', (e) => { if (e.deltaY > 0) tryNudge(); }, { passive: true });
    on(window, 'touchstart', (e) => { touchY = e.touches[0] ? e.touches[0].clientY : null; }, { passive: true });
    on(window, 'touchmove', (e) => {
      const y = e.touches[0] ? e.touches[0].clientY : null;
      if (touchY !== null && y !== null && touchY - y > 28) { touchY = null; tryNudge(); }
    }, { passive: true });
    on(window, 'keydown', (e) => { if (['ArrowDown', 'PageDown', 'End', ' '].includes(e.key) && (e.target === document.body || e.target === document.documentElement)) tryNudge(); });
  }

  // fetch the sparkle and its chime while the guest is still on their way down
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    near.disconnect();
    sparkle.preload = 'auto';
    sfx.prime('assets/audio/chime.m4a');
  }, { rootMargin: '120% 0px' });
  near.observe(sec);

  // the counter columns for the day: each digit spins up to its value
  if (G() && !reduce) {
    $$('.odo__strip', card).forEach((strip, i) => {
      const target = Number(strip.textContent.trim()) || 0, seq = [];
      for (let turn = 0; turn <= i; turn++) for (let d = 0; d < 10; d++) seq.push(d);
      for (let d = 0; d <= target; d++) seq.push(d);
      strip.innerHTML = seq.map((d) => `<span>${d}</span>`).join('');
      strip.style.setProperty('--n', seq.length);
    });
  }

  // ----- the seal gives a little under the thumb -----
  const press = (down) => {
    const gsap = G();
    if (state !== 'sealed' || !gsap || reduce) return;
    gsap.to(whole, { scale: down ? .92 : 1, duration: down ? .12 : .4, ease: down ? 'power2.out' : 'back.out(3)', overwrite: true });
  };
  tap.addEventListener('pointerdown', () => press(true));
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => tap.addEventListener(t, () => press(false)));
  tap.addEventListener('click', open);
  hint.addEventListener('click', open);

  function open() {
    if (state !== 'sealed') return;
    state = 'opening';
    tap.disabled = true;
    hint.disabled = true;
    sfx.unlock();
    failsafe = setTimeout(finish, 7000); // whatever happens, the rest of the invitation is never held back
    const gsap = G();
    if (!gsap || reduce) { plain(); return; }
    try { cinematic(gsap); } catch (err) { console.error(err); plain(); }
  }

  function plain() {
    sec.classList.add('is-plain');
    if (!reduce) celebrate();
    finish();
  }

  function celebrate() {
    const r = card.getBoundingClientRect();
    petalBurst({ x: r.left + r.width / 2, y: r.top + r.height * .45, count: 48 });
    const gsap = G();
    sparkle.muted = true;
    sparkle.currentTime = 0;
    if (gsap) gsap.set(sparkle, { opacity: 1 }); else sparkle.style.opacity = '1';
    const p = sparkle.play();
    if (p) p.catch(() => {});
    sparkle.addEventListener('ended', () => { if (gsap) gsap.to(sparkle, { opacity: 0, duration: .5 }); else sparkle.style.opacity = '0'; }, { once: true });
    if (!sfx.chime() && sound.enabled) { sparkle.muted = false; } // chime not ready: let the video's own track (if any) try
    buzz([12, 40, 18]);
  }

  function retitle() {
    ink.textContent = 'The secret is out';
    sub.textContent = 'We can’t wait to celebrate with you';
  }

  function finish() {
    if (state === 'open') return;
    state = 'open';
    clearTimeout(failsafe);
    sec.classList.add('is-open');
    if (ink.textContent !== 'The secret is out') retitle();
    live.textContent = 'Our wedding date: Sunday, 31 January 2027, at Umaid Palace, Dausa.';
    try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
    ungate();
  }

  // the date writes itself onto the card once it has landed
  function writeDate(gsap) {
    const q = (sel) => $(sel, card);
    const strips = $$('.odo__strip', card);
    // each counter column is as wide as its final digit, so "31" sits naturally once it stops
    strips.forEach((strip) => {
      const lastDigit = strip.lastElementChild, size = parseFloat(getComputedStyle(strip).fontSize);
      if (lastDigit && size) strip.parentElement.style.width = `${(lastDigit.offsetWidth / size).toFixed(3)}em`;
    });
    const tl = gsap.timeline();
    tl.fromTo(q('.savecard__rule'), { opacity: 0, scaleX: 0 }, { opacity: 1, scaleX: 1, duration: .8, ease: 'power2.out' }, 0)
      .fromTo(q('.savecard__row'), { opacity: 0 }, { opacity: 1, duration: .35 }, .05)
      .fromTo($$('.savecard__bar', card), { scaleY: 0 }, { scaleY: 1, duration: .7, ease: 'power2.out', stagger: .08 }, .1)
      .fromTo(q('.savecard__side--l'), { x: -16, opacity: 0 }, { x: 0, opacity: 1, duration: .8, ease: 'power3.out' }, .3)
      .fromTo(q('.savecard__side--r'), { x: 16, opacity: 0 }, { x: 0, opacity: 1, duration: .8, ease: 'power3.out' }, .3);
    strips.forEach((strip, i) => {
      const n = strip.children.length;
      tl.fromTo(strip, { y: 0, yPercent: 0 }, { yPercent: (-100 * (n - 1)) / n, duration: 1.25 + i * .45, ease: 'power3.out' }, .05);
    });
    tl.add(() => buzz(16), 1.7)
      .fromTo(q('.savecard__year'), { opacity: 0, letterSpacing: '.8em' }, { opacity: 1, letterSpacing: '.34em', duration: 1.1, ease: 'power3.out' }, .9)
      .fromTo(q('.savecard__line'), { opacity: 1, clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power2.out' }, 1.3)
      .fromTo(q('.savecard__place'), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .8, ease: 'power2.out' }, 1.9)
      .fromTo(q('.savecard__sheen'), { opacity: 1, xPercent: -60 }, { xPercent: 60, duration: 1.4, ease: 'power2.inOut' }, 1.7)
      .to(q('.savecard__sheen'), { opacity: 0, duration: .3 }, 2.9);
    return tl;
  }

  function cinematic(gsap) {
    const [halfA, halfB] = $$('.seal__half', seal);
    const parts = $$('.envelope__halo, .envelope__back, .envelope__inside, .envelope__glow, .envelope__flap, .envelope__pocket, .envelope__shadow', env);
    const glow = $('.envelope__glow', env), shadow = $('.envelope__shadow', env);
    const dim = $('.envelope__flap-dim', flap), indim = $('.envelope__flap-indim', flap);
    const sr = seal.getBoundingClientRect();
    const fall = env.offsetHeight * 1.2, half = 1.05 / 2;
    gsap.killTweensOf([whole, env, hint]);
    gsap.set(env, { rotate: 0 });
    gsap.set(flap, { transformPerspective: 1100 }); // a fixed camera depth; tweening it from none would stretch the flap
    gsap.timeline()
      // 1 · the seal gives under the thumb, cracks in two and falls away
      .to(whole, { scale: .86, duration: .1, ease: 'power2.in' })
      .add(() => { sparkBurst(sr.left + sr.width / 2, sr.top + sr.height / 2, 30); sfx.crack(); buzz([14, 30, 10]); })
      .set(whole, { opacity: 0 })
      .set([halfA, halfB], { opacity: 1 })
      .set($$('.seal__ring', seal), { opacity: 0, animation: 'none' })
      .to(halfA, { xPercent: -55, yPercent: 150, rotate: -42, duration: 1, ease: 'power2.in' }, '<')
      .to(halfB, { xPercent: 65, yPercent: 135, rotate: 54, duration: 1, ease: 'power2.in' }, '<')
      .to([halfA, halfB], { opacity: 0, duration: .35, ease: 'power1.in' }, '<.65')
      .to([hint, head], { opacity: 0, duration: .45, ease: 'power1.out' }, .1)
      // 2 · the flap swings open towards us: its paper darkens as it turns from the light, the liner brightens as it comes round
      .to(shadow, { opacity: 0, duration: .3 }, .2)
      .to(flap, { rotateX: 180, duration: 1.05, ease: 'power2.inOut' }, .22)
      .to(dim, { opacity: .3, duration: half, ease: 'power1.in' }, .22)
      .set(flap, { zIndex: 2 }, .22 + half)
      .fromTo(indim, { opacity: .6 }, { opacity: 0, duration: half, ease: 'power1.out', immediateRender: false }, .22 + half)
      .to(glow, { opacity: 1, duration: .9, ease: 'power1.out' }, .55)
      // 3 · the card slides up out of the pocket
      .add(() => sfx.slide(), 1.05)
      .to(card, { yPercent: -59.3, duration: 1.05, ease: 'power3.inOut' }, 1.05)
      // 4 · the envelope falls away beneath the card, and the card comes forward to the centre
      .to(parts, { y: fall, duration: 1, ease: 'power2.in' }, 2)
      .to(parts, { opacity: 0, duration: .55, ease: 'power1.in' }, 2.45)
      .set(card, { zIndex: 8 }, 2.62)
      .to(card, { yPercent: 0, scale: 1, duration: 1.05, ease: 'power3.inOut' }, 2.35)
      .add(celebrate, 2.85)
      .add(writeDate(gsap), 3)
      // 5 · the heading turns, the page is released, and a cue invites the guest on
      .add(retitle, 3.15)
      .set(head, { opacity: 1 }, 3.15)
      .fromTo(ink, { clipPath: 'inset(0% 100% 0% 0%)', y: 10 }, { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 1.6, ease: 'power2.out', immediateRender: false }, 3.15)
      .fromTo(sub, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .9, ease: 'power2.out', immediateRender: false }, 3.6)
      .add(finish, 3.3)
      .add(() => gsap.set(card, { clearProps: 'transform' }), 3.45)
      .to(next, { opacity: 1, duration: .8 }, 5.8);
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
