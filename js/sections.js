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
export function initStory(photos) {
  const stage = $('#storyStage'), bg = $('#storyBg');
  photos.forEach((p, i) => {
    const fig = document.createElement('figure');
    fig.className = 'story__photo';
    const img = new Image();
    img.src = p.src;
    img.alt = p.alt || `Preetika and Himanshu, photo ${i + 1}`;
    img.decoding = 'async';
    if (p.position) img.style.objectPosition = p.position;
    fig.append(img);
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
export function initEnvelopes() {
  const envs = $$('.env');
  const sparkle = $('#sparkle');
  const reveal = $('#dateReveal');
  let opened = 0, done = false;

  function celebrate() {
    if (done) return;
    done = true;
    const gsap = G();
    const box = $('#envelopes').getBoundingClientRect();
    petalBurst({ x: box.left + box.width / 2, y: box.top + box.height / 2, count: 50 });
    sparkle.currentTime = 0;
    if (gsap) gsap.set(sparkle, { opacity: 1 });
    else sparkle.style.opacity = '1';
    playWithSound(sparkle);
    sparkle.addEventListener('ended', () => { if (gsap) gsap.to(sparkle, { opacity: 0, duration: .4 }); else sparkle.style.opacity = '0'; }, { once: true });
    buzz([12, 40, 18]);
    const items = reveal.children;
    if (gsap) {
      gsap.timeline({ delay: .5 })
        .fromTo(items[0], { y: 20, opacity: 0, letterSpacing: '.8em' }, { y: 0, opacity: 1, letterSpacing: '.3em', duration: 1, ease: 'power3.out' })
        .fromTo(items[1], { scale: .3, opacity: 0, filter: 'blur(12px)' }, { scale: 1, opacity: 1, filter: 'blur(0px)', duration: 1.1, ease: 'back.out(1.8)' }, '-=.5')
        .fromTo(items[2], { clipPath: 'inset(0% 100% 0% 0%)', opacity: 1 }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power2.out' }, '-=.4');
    } else [...items].forEach((el) => { el.style.opacity = '1'; });
  }

  envs.forEach((env) => {
    env.addEventListener('click', () => {
      if (env.dataset.open) return;
      env.dataset.open = '1';
      env.setAttribute('aria-label', `${$('.env__lbl', env).textContent}: ${$('.env__num', env).textContent}`);
      const r = env.getBoundingClientRect();
      sparkBurst(r.left + r.width / 2, r.top + r.height * .66, 22);
      buzz(10);
      const gsap = G();
      const seal = $('.env__seal', env), flap = $('.env__flap', env), card = $('.env__card', env), num = $('.env__num', env);
      if (gsap) {
        gsap.timeline()
          .to(seal, { scale: 1.3, duration: .14, ease: 'power1.out' })
          .to(seal, { scale: 0, rotate: 120, opacity: 0, duration: .32, ease: 'back.in(2)' })
          .to(flap, { rotateX: 180, duration: .55, ease: 'power2.inOut' }, '-=.08')
          .set(flap, { zIndex: 0 })
          .to(card, { yPercent: -64, duration: .75, ease: 'back.out(1.7)' })
          .from(num, { scale: .3, opacity: 0, duration: .5, ease: 'back.out(3)' }, '-=.45');
      } else {
        seal.style.opacity = '0'; flap.style.zIndex = '0'; card.style.transform = 'translateY(-64%)';
      }
      opened++;
      if (opened === envs.length) setTimeout(celebrate, 1100);
    });
  });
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
  const note = $('#cdNote'), hand = $('#astroHand'), ring = $('#astroSec');
  let counted = false, handDeg = null, lastSec = null;

  const flip = (el, v) => {
    if (el.textContent === v) return;
    el.textContent = v;
    const gsap = G();
    if (gsap) gsap.fromTo(el, { rotateX: -90, opacity: 0, transformPerspective: 400 }, { rotateX: 0, opacity: 1, duration: .55, ease: 'back.out(1.8)' });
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
    gsap.to(o, { v: days, duration: 2.6, ease: 'power3.out', delay: .6, onUpdate: () => { els.d.textContent = String(Math.round(o.v)); }, onComplete: () => { counted = true; } });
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
