// All scroll motion: Lenis smooth scrolling + GSAP ScrollTrigger. Every section has its own choreography.
// Speed rules: what moves every frame is transform or opacity (the GPU does those without repainting),
// clip-path is kept to single lines of text, and nothing animates a CSS filter.
import { petalBurst, sparkBurst } from './fx.js';
import { sound } from './sound.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const toMoments = () => document.getElementById('moments')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
const easeInOutCubic = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function initMotion() {
  const { gsap, ScrollTrigger, Lenis } = window;
  if (!gsap || !ScrollTrigger || reduceMotion) return { start() {}, openInvite: toMoments };
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };
  const write = { clipPath: 'inset(0% 0% 0% 0%)', y: 0 };
  const unwritten = { clipPath: 'inset(0% 100% 0% 0%)', y: 10 };
  // A reveal tied to the scroll position rather than a clock: it moves with the guest's finger and is complete
  // a moment after the element enters the screen, so nothing can be scrolled past before it has appeared.
  const scrubIn = (targets, from, to, trigger, start, end) =>
    gsap.fromTo(targets, from, { ...to, ease: 'none', scrollTrigger: { trigger, start, end, scrub: .4 } });

  // ---------- smooth wheel scrolling for mouse and trackpad ----------
  // Phones keep their own native scrolling (already smooth), which also spares them a second scroll
  // handler on every frame. The address bar sliding in and out never re-measures the page.
  ScrollTrigger.config({ ignoreMobileResize: true });
  let lenis = null;
  if (Lenis && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  // a gentle scripted glide for phones; the guest's own touch takes over at once
  function glideTo(y, duration) {
    const proxy = { y: scrollY };
    const off = () => { removeEventListener('touchstart', stop); removeEventListener('wheel', stop); };
    const tween = gsap.to(proxy, { y, duration, ease: 'power3.inOut', onUpdate: () => scrollTo(0, proxy.y), onComplete: off });
    function stop() { tween.kill(); off(); }
    addEventListener('touchstart', stop, { passive: true });
    addEventListener('wheel', stop, { passive: true });
  }

  // Section choreography is created AFTER the two pinned scenes (opening, gallery), so every trigger
  // is measured with the pins' extra scroll length already in place.
  function setupSections() {
  // Let each illustration carry a different harmony. The written details stay quiet.
  const scenes = [
    ['#inviteCard', [50,57,66], 74],
    ['#evHaldi .event__art', [55,62,71], 71],
    ['#evGlam .event__art', [47,54,62], 69],
    ['#evWedding .event__art', [50,57,66], 66],
    ['#venueFrame', [45,57,64], 62],
  ];
  for (const [trigger, chord, key] of scenes) {
    ScrollTrigger.create({
      trigger, start: 'top 83%', end: 'bottom 35%',
      onUpdate(st) {
        if (st.isActive && !ScrollTrigger.isRefreshing) sound.move(chord, st.getVelocity());
      },
      onEnter(st) {
        if (!ScrollTrigger.isRefreshing && st.isActive) sound.crossing(key, 1, st.getVelocity());
      },
    });
  }
  // ---------- shared: script titles write themselves in; other lines rise ----------
  $$('.title .ink')
    .filter((el) => el.id !== 'momentsInk' && !el.classList.contains('no-write') && !el.closest('.invite__names'))
    .forEach((el) => gsap.fromTo(el, unwritten, { ...write, duration: 2, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 86%' } }));
  $$('[data-rise]').forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));

  // ---------- INVITATION: Ganesha's rays open, the gold arch is drawn, every line is inked in, all with the scroll ----------
  scrubIn('.blessing__rays', { scale: .3, opacity: 0 }, { scale: 1, opacity: 1 }, '#blessing', 'top 100%', 'top 60%');
  scrubIn('.blessing__ganesha', { scale: .55, rotate: -14, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1 }, '#blessing', 'top 100%', 'top 76%');
  scrubIn('.blessing .mantra', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, '.blessing .mantra', 'top 100%', 'top 84%');
  const card = $('#inviteCard');
  scrubIn(card, { opacity: 0, y: 60 }, { opacity: 1, y: 0 }, card, 'top 100%', 'top 84%');
  // The gold arch keeps one line width however the card stretches (non-scaling-stroke), and such lines measure
  // their dashes in screen pixels, so each line's on-screen length is measured for the drawing effect.
  const outline = card.querySelector('.invite__outline'), lines = [...outline.querySelectorAll('.draw')];
  const measureLines = () => {
    const m = outline.getScreenCTM(), sx = m ? m.a : 1, sy = m ? m.d : 1;
    lines.forEach((p) => {
      const total = p.getTotalLength();
      let len = 0, prev = null;
      for (let i = 0; i <= 80; i++) {
        const pt = p.getPointAtLength((total * i) / 80), x = pt.x * sx, y = pt.y * sy;
        if (prev) len += Math.hypot(x - prev.x, y - prev.y);
        prev = { x, y };
      }
      p.dataset.len = Math.ceil(len) + 8;
      p.style.strokeDasharray = `${p.dataset.len} ${p.dataset.len}`;
    });
  };
  measureLines();
  gsap.fromTo(lines, { strokeDashoffset: (i, el) => +el.dataset.len }, { strokeDashoffset: 0, ease: 'none',
    scrollTrigger: { trigger: card, start: 'top 92%', end: 'center 66%', scrub: .4, invalidateOnRefresh: true, onRefreshInit: measureLines } });
  card.querySelectorAll('.invite__names .ink').forEach((el) => scrubIn(el, unwritten, write, el, 'top 98%', 'top 78%'));
  card.querySelectorAll('.invite__lead, .invite__names .amp, .divider, .label, .invite__family, .invite__note')
    .forEach((el) => scrubIn(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0 }, el, 'top 100%', 'top 86%'));
  gsap.fromTo('.mandala', { scale: .8 }, { scale: 1.15, ease: 'none', scrollTrigger: { trigger: '.sec--invite', start: 'top bottom', end: 'bottom top', scrub: true } });

  // ---------- SECRET: the three envelopes drop into the spotlight one by one, then the guide and the Save the Date card ----------
  gsap.timeline({ scrollTrigger: { trigger: '#envs', start: 'top 82%' } })
    .from('.envcol', { y: -60, rotate: (i) => [-9, 4, 8][i], opacity: 0, duration: 1, stagger: .16, ease: 'back.out(1.5)', clearProps: 'transform,opacity' })
    .from('#plaque', { y: 46, opacity: 0, duration: 1, ease: 'power3.out', clearProps: 'transform,opacity' }, .25)
    .from('#secretGuide', { y: 18, opacity: 0, duration: .8, ease: 'power2.out', clearProps: 'transform,opacity' }, .55);

  // ---------- COUNTDOWN: the astrolabe assembles itself ----------
  gsap.timeline({ scrollTrigger: { trigger: '#astro', start: 'top 80%' } })
    .from('#astro', { scale: .6, rotate: -40, opacity: 0, duration: 1.4, ease: 'power3.out' })
    .fromTo('#astro .draw', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2, stagger: .25, ease: 'power2.inOut' }, '<.2')
    .from('.astro__spin--ticks', { scale: .82, opacity: 0, duration: 1.2, ease: 'power2.out' }, '<.3')
    .from('.astro__spin--stars', { scale: .5, opacity: 0, duration: 1, ease: 'back.out(2.2)' }, '<.4')
    .from('.astro__center', { scale: .5, opacity: 0, duration: 1, ease: 'back.out(1.8)' }, '<')
    .from('.flip', { y: 50, rotateX: -70, opacity: 0, duration: 1, stagger: .14, ease: 'back.out(1.6)' }, '<.4');
  gsap.fromTo('.count-bg', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.sec--count', start: 'top bottom', end: 'bottom top', scrub: true } });

  // ---------- CELEBRATIONS: banner blooms, gold line draws, each card arrives its own way ----------
  gsap.from('#datesBanner', { scale: .4, rotate: -8, opacity: 0, duration: 1.2, ease: 'back.out(2.2)', scrollTrigger: { trigger: '#datesBanner', start: 'top 88%' } });
  const rail = { trigger: '#timeline', start: 'top 70%', end: 'bottom 70%', scrub: .6 };
  gsap.to('#timelineFill', { scaleY: 1, ease: 'none', scrollTrigger: rail });
  // the glowing dot rides down the line (moved with transform, not `top`, so the page never re-lays out)
  gsap.fromTo('#timelineDot', { y: 0 }, { y: () => $('.timeline__rail').offsetHeight, ease: 'none', scrollTrigger: { ...rail, invalidateOnRefresh: true } });
  $$('.day').forEach((el) => gsap.from(el, { x: -50, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
  $$('.event').forEach((ev) => {
    gsap.timeline({ scrollTrigger: { trigger: ev, start: 'top 92%' } })
      .fromTo(ev, { opacity: 0, y: 70, scale: .95 }, { opacity: 1, y: 0, scale: 1, duration: 1.1, ease: 'power3.out', clearProps: 'transform' })
      .from(ev.querySelector('.event__art'), { scale: 1.3, duration: 1.6, ease: 'power3.out' }, '<')
      .from(ev.querySelectorAll('.event__name, .event__hi'), { y: 24, opacity: 0, duration: .8, stagger: .1, ease: 'power3.out' }, '-=1.2')
      .from(ev.querySelector('.event__time'), { scale: .4, opacity: 0, duration: .8, ease: 'back.out(2.6)' }, '-=.5')
      .from(ev.querySelectorAll('.event__flow li, .event__dress, .cal-link'), { y: 20, opacity: 0, duration: .7, stagger: .1, ease: 'power2.out' }, '-=.4');
    const art = ev.querySelectorAll('.event__art img, .event__art video');
    gsap.fromTo(art, { yPercent: -7, scale: 1.16 }, { yPercent: 7, scale: 1.16, ease: 'none', scrollTrigger: { trigger: ev, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  ScrollTrigger.create({ trigger: '#evHaldi', start: 'top 60%', once: true, onEnter: () => petalBurst({ shower: true, count: 36, kind: 'marigold' }) });
  ScrollTrigger.create({ trigger: '#evGlam', start: 'top 60%', once: true, onEnter: () => {
    const ev = $('#evGlam');
    ev.classList.add('is-shine');
    for (let i = 0; i < 5; i++) setTimeout(() => { const { r } = center(ev); sparkBurst(r.left + r.width * (.2 + Math.random() * .6), r.top + r.height * (.15 + Math.random() * .4), 18); }, i * 220);
  } });
  ScrollTrigger.create({ trigger: '#evWedding', start: 'top 60%', once: true, onEnter: () => {
    const ev = $('#evWedding');
    ev.classList.add('is-bloom');
    const { x, r } = center(ev);
    petalBurst({ x, y: r.top + r.height * .3, count: 40, kind: 'rose' });
  } });

  // ---------- VENUE: the real palace rises into view in its arch, then the facts settle in ----------
  gsap.timeline({ scrollTrigger: { trigger: '#venueFrame', start: 'top 88%' } })
    .fromTo('#venueFrame', { opacity: 0, y: 70, scale: .94 }, { opacity: 1, y: 0, scale: 1, duration: 1.2, ease: 'power3.out', clearProps: 'transform' })
    .from('.venue__facts span', { y: 18, opacity: 0, duration: .6, stagger: .12, ease: 'power2.out' }, '-=.5');
  gsap.fromTo('.venue-bg img', { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.sec--venue', start: 'top bottom', end: 'bottom top', scrub: true } });

  // ---------- FAMILIES: the flames card glows in, two lines arrive from either side and meet ----------
  gsap.from('#famCard', { scale: .82, opacity: 0, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '#famCard', start: 'top 82%' } });
  gsap.timeline({ scrollTrigger: { trigger: '#families-title', start: 'top 85%' } })
    .from('#famA', { x: () => -innerWidth * .6, opacity: 0, duration: 1.4, ease: 'power3.out' })
    .from('#famB', { x: () => innerWidth * .6, opacity: 0, duration: 1.4, ease: 'power3.out' }, '<.15')
    .add(() => { const { x, y } = center($('#families-title')); sparkBurst(x, y, 30); }, '-=.3');

  // ---------- FOOTER: the portrait settles, the monogram glows in ----------
  gsap.fromTo('#footerPhoto', { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.from('#footerMono', { scale: .6, opacity: 0, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '#footerMono', start: 'top 90%' } });
  }

  // ---------- MOMENTS: a pinned photo story. Each photo rises into the arch, the screen takes on its colours ----------
  // The wipe is two layers moving in opposite directions (the frame slides up, the picture inside slides down by
  // the same amount), which looks like a reveal from below but is pure GPU movement: no repainting while scrolling.
  function setupStory() {
    const photos = $$('.story__photo'), bgs = $$('#storyBg img'), n = photos.length;
    if (!n) return;
    const inners = photos.map((p) => p.querySelector('.story__inner'));
    const imgs = photos.map((p) => p.querySelector('img'));
    const now = $('#storyNow'), bar = $('#storyBar');
    gsap.set(photos.slice(1), { yPercent: 100 });
    gsap.set(inners.slice(1), { yPercent: -100 });
    gsap.set(bgs.slice(1), { opacity: 0 });
    let shown = 1;
    const tones = [66, 62, 74, 76, 73];
    const chords = [[50,57,66],[47,54,62],[55,62,69],[45,57,64],[45,57,61]];
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '#momentsPin', start: 'top top', end: () => `+=${Math.max(1, n - 1) * innerHeight * .7}`,
        pin: true, scrub: .4, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (st) => {
          bar.style.transform = `scale3d(${st.progress.toFixed(4)}, 1, 1)`;
          const i = Math.min(n, Math.floor(st.progress * (n - 1) + .5) + 1);
          const velocity = st.getVelocity();
          if (st.isActive && !ScrollTrigger.isRefreshing) sound.move(chords[(i - 1) % chords.length], velocity);
          if (i !== shown) {
            shown = i;
            now.textContent = String(i).padStart(2, '0');
            if (!ScrollTrigger.isRefreshing) sound.crossing(tones[(i - 1) % tones.length], st.direction, velocity);
          }
        },
      },
    });
    for (let i = 1; i < n; i++) {
      const t = i - 1;
      tl.to(imgs[i - 1], { scale: 1.1, duration: 1 }, t)
        .fromTo(photos[i], { yPercent: 100 }, { yPercent: 0, duration: .75, ease: 'power2.inOut' }, t + .15)
        .fromTo(inners[i], { yPercent: -100 }, { yPercent: 0, duration: .75, ease: 'power2.inOut' }, t + .15)
        .fromTo(imgs[i], { scale: 1.3, yPercent: 6 }, { scale: 1, yPercent: 0, duration: .85, ease: 'power2.out' }, t + .15)
        .to(bgs[i], { opacity: 1, duration: .5 }, t + .3);
    }
  }

  // ---------- OPENING: the camera pushes into the arch and lands straight on the photos ----------
  let openingTl = null;
  function setupOpening() {
    document.documentElement.classList.add('has-pin');
    const stage = $('#openingStage');
    let throughArch = false;
    openingTl = gsap.timeline({
      scrollTrigger: {
        id: 'arch', trigger: '#opening', start: 'top top', end: '+=115%', pin: true, scrub: .8,
        // the "Open the invitation" button steps aside as soon as the camera starts moving
        onUpdate(st) {
          stage.classList.toggle('is-scrolled', st.progress > .01);
          if (ScrollTrigger.isRefreshing) return;
          const velocity = st.getVelocity();
          sound.move([50,57,64], velocity);
          if (!throughArch && st.progress > .61) {
            throughArch = true;
            sound.crossing(66, 1, velocity);
          } else if (throughArch && st.progress < .37) {
            throughArch = false;
            sound.crossing(57, -1, velocity);
          }
        },
        // once behind us, the opening is hidden and its loops (name shimmer, rings) rest
        onLeave: () => { gsap.set('#opening', { visibility: 'hidden' }); $('#opening').classList.add('is-left'); dispatchEvent(new Event('opening:leave')); },
        onEnterBack: () => { gsap.set('#opening', { visibility: 'visible' }); $('#opening').classList.remove('is-left'); dispatchEvent(new Event('opening:back')); },
      },
    })
      // the camera pushes in; as soon as it is inside the dark of the arch, the photos rise out of the night
      .to('#openingZoom', { scale: 3.6, ease: 'power2.in', duration: .55 }, 0)
      .to('#namesCopy', { opacity: 0, y: -90, scale: .92, ease: 'power1.in', duration: .28 }, 0)
      .to('#openingNight', { opacity: 1, ease: 'power1.in', duration: .16 }, .34)
      .to('#opening', { opacity: 0, ease: 'none', duration: .2 }, .48)
      .fromTo('#momentsInk', unwritten, { ...write, ease: 'power2.out', duration: .2 }, .58)
      .from('#momentsSub', { y: 24, opacity: 0, duration: .14 }, .7)
      .from('#storyStage', { y: 120, opacity: 0, duration: .26, ease: 'power2.out' }, .56)
      .from('#storyMeta', { opacity: 0, duration: .1 }, .84);
  }

  addEventListener('load', () => ScrollTrigger.refresh());

  return {
    start() {
      setupOpening();
      setupStory();
      setupSections();
      ScrollTrigger.refresh();
      if (lenis) lenis.start();
    },
    // "Open the invitation": glide through the whole camera push and land on the first photo
    openInvite() {
      const st = openingTl && openingTl.scrollTrigger;
      if (!st) { toMoments(); return; }
      const target = st.end + 2;
      if (lenis) lenis.scrollTo(target, { duration: 2.6, easing: easeInOutCubic, lock: true, force: true });
      else glideTo(target, 2.6);
    },
  };
}
