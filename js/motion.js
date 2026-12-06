// All scroll motion: Lenis smooth scrolling + GSAP ScrollTrigger. Every section has its own choreography.
import { petalBurst, sparkBurst } from './fx.js';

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
  const write = { clipPath: 'inset(0% 0% 0% 0%)', filter: 'blur(0px)', y: 0 };
  const unwritten = { clipPath: 'inset(0% 100% 0% 0%)', filter: 'blur(6px)', y: 10 };

  // ---------- smooth scroll (touch stays native, so phones feel normal) ----------
  let lenis = null;
  if (Lenis) {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  // Section choreography is created AFTER the two pinned scenes (opening, gallery), so every trigger
  // is measured with the pins' extra scroll length already in place.
  function setupSections() {
  // ---------- shared: script titles write themselves in; other lines rise ----------
  $$('.title .ink')
    .filter((el) => el.id !== 'momentsInk' && !el.classList.contains('no-write') && !el.closest('.invite__names') && !el.closest('.thanks'))
    .forEach((el) => gsap.fromTo(el, unwritten, { ...write, duration: 2, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 86%' } }));
  $$('[data-rise]').forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));

  // ---------- INVITATION: Ganesha's rays open, the gold arch is drawn, every line is inked in ----------
  gsap.timeline({ scrollTrigger: { trigger: '#blessing', start: 'top 82%' } })
    .from('.blessing__rays', { scale: 0, opacity: 0, duration: 1.6, ease: 'power3.out' })
    .from('.blessing__ganesha', { scale: .4, rotate: -20, opacity: 0, duration: 1.3, ease: 'back.out(1.8)' }, '<.1')
    .fromTo('.blessing .mantra', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'power2.out' }, '-=.6');
  const card = $('#inviteCard');
  const inks = (sel) => card.querySelectorAll(sel);
  gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 78%' } })
    .from(card, { opacity: 0, y: 50, duration: .9, ease: 'power2.out' })
    .fromTo(inks('.draw'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut' }, '<.2')
    .fromTo(inks('.invite__lead'), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power2.out' }, '<.6')
    .fromTo(inks('.invite__names .ink'), unwritten, { ...write, duration: 1.5, stagger: .55, ease: 'power2.inOut' }, '-=.3')
    .from(inks('.invite__names .amp'), { scale: 0, opacity: 0, duration: .7, ease: 'back.out(3)' }, '<.6')
    .from(inks('.divider'), { scaleX: 0, opacity: 0, duration: .9, ease: 'power3.out' }, '-=.2')
    .fromTo(inks('.label, .invite__family, .invite__note'), { clipPath: 'inset(0% 100% 0% 0%)', opacity: 0 }, { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: .9, stagger: .28, ease: 'power2.out' }, '-=.3');
  gsap.fromTo('.mandala', { scale: .8 }, { scale: 1.15, ease: 'none', scrollTrigger: { trigger: '.sec--invite', start: 'top bottom', end: 'bottom top', scrub: true } });

  // ---------- SECRET: envelopes tumble in ----------
  gsap.from('.env', { y: -110, rotate: (i) => [-14, 6, 16][i] || 0, opacity: 0, duration: 1.2, stagger: .2, ease: 'bounce.out', scrollTrigger: { trigger: '#envelopes', start: 'top 82%' } });

  // ---------- COUNTDOWN: the astrolabe assembles itself ----------
  gsap.timeline({ scrollTrigger: { trigger: '#astro', start: 'top 80%' } })
    .from('#astro', { scale: .6, rotate: -40, opacity: 0, duration: 1.4, ease: 'power3.out' })
    .fromTo('#astro .draw', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2, stagger: .25, ease: 'power2.inOut' }, '<.2')
    .from('#astroTicks line', { opacity: 0, duration: .25, stagger: .015 }, '<.3')
    .from('#astroStars path', { scale: 0, transformOrigin: '50% 50%', duration: .5, stagger: .06, ease: 'back.out(3)' }, '<.4')
    .from('.astro__center', { scale: .5, opacity: 0, duration: 1, ease: 'back.out(1.8)' }, '<')
    .from('.flip', { y: 50, rotateX: -70, opacity: 0, duration: 1, stagger: .14, ease: 'back.out(1.6)' }, '<.4');
  gsap.fromTo('.count-bg', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.sec--count', start: 'top bottom', end: 'bottom top', scrub: true } });

  // ---------- CELEBRATIONS: banner blooms, gold line draws, each card arrives its own way ----------
  gsap.from('#datesBanner', { scale: .4, rotate: -8, opacity: 0, duration: 1.2, ease: 'back.out(2.2)', scrollTrigger: { trigger: '#datesBanner', start: 'top 88%' } });
  const rail = { trigger: '#timeline', start: 'top 70%', end: 'bottom 70%', scrub: .6 };
  gsap.to('#timelineFill', { scaleY: 1, ease: 'none', scrollTrigger: rail });
  gsap.to('#timelineDot', { top: '100%', ease: 'none', scrollTrigger: { ...rail } });
  $$('.day').forEach((el) => gsap.from(el, { x: -50, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
  $$('.event').forEach((ev) => {
    gsap.timeline({ scrollTrigger: { trigger: ev, start: 'top 85%' } })
      .fromTo(ev, { clipPath: 'inset(0% 100% 0% 0% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 1.3, ease: 'power3.inOut', clearProps: 'clipPath' })
      .from(ev.querySelector('.event__art'), { scale: 1.3, duration: 1.6, ease: 'power3.out' }, '<')
      .from(ev.querySelectorAll('.event__name, .event__hi'), { y: 24, opacity: 0, duration: .8, stagger: .1, ease: 'power3.out' }, '-=1')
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

  // ---------- VENUE: the real palace rises into its arch, then the facts settle in ----------
  gsap.timeline({ scrollTrigger: { trigger: '#venueFrame', start: 'top 82%' } })
    .fromTo('#venueFrame', { clipPath: 'inset(100% 0% 0% 0%)', y: 50 }, { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 1.5, ease: 'power3.inOut', clearProps: 'clipPath' })
    .from('.venue__facts span', { y: 18, opacity: 0, duration: .6, stagger: .12, ease: 'power2.out' }, '-=.3');
  gsap.fromTo('.venue-bg img', { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.sec--venue', start: 'top bottom', end: 'bottom top', scrub: true } });

  // ---------- FAMILIES: the flames card glows in, two lines arrive from either side and meet ----------
  gsap.from('#famCard', { scale: .82, opacity: 0, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '#famCard', start: 'top 82%' } });
  gsap.timeline({ scrollTrigger: { trigger: '#families-title', start: 'top 85%' } })
    .from('#famA', { x: () => -innerWidth * .6, opacity: 0, duration: 1.4, ease: 'power3.out' })
    .from('#famB', { x: () => innerWidth * .6, opacity: 0, duration: 1.4, ease: 'power3.out' }, '<.15')
    .add(() => { const { x, y } = center($('#families-title')); sparkBurst(x, y, 30); }, '-=.3');

  // ---------- FOOTER: the portrait settles, the monogram glows in ----------
  gsap.fromTo('#footerPhoto', { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.from('#footerMono', { scale: .6, opacity: 0, filter: 'blur(8px)', duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '#footerMono', start: 'top 90%' } });
  }

  // ---------- MOMENTS: a pinned photo story. Each photo rises into the arch, the screen takes on its colours ----------
  function setupStory() {
    const photos = $$('.story__photo'), bgs = $$('#storyBg img'), n = photos.length;
    if (!n) return;
    const now = $('#storyNow'), bar = $('#storyBar');
    gsap.set(photos.slice(1), { clipPath: 'inset(100% 0% 0% 0%)' });
    gsap.set(bgs.slice(1), { opacity: 0 });
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '#momentsPin', start: 'top top', end: () => `+=${Math.max(1, n - 1) * innerHeight * .85}`,
        pin: true, scrub: .8, invalidateOnRefresh: true,
        onUpdate: (st) => {
          bar.style.transform = `scaleX(${st.progress})`;
          now.textContent = String(Math.min(n, Math.floor(st.progress * (n - 1) + .5) + 1)).padStart(2, '0');
        },
      },
    });
    for (let i = 1; i < n; i++) {
      const t = i - 1;
      tl.to(photos[i - 1].querySelector('img'), { scale: 1.1, duration: 1 }, t)
        .fromTo(photos[i], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .75, ease: 'power2.inOut' }, t + .15)
        .fromTo(photos[i].querySelector('img'), { scale: 1.3, yPercent: 6 }, { scale: 1, yPercent: 0, duration: .85, ease: 'power2.out' }, t + .15)
        .to(bgs[i], { opacity: 1, duration: .5 }, t + .3);
    }
  }

  // ---------- OPENING: the camera pushes into the arch and lands straight on the photos ----------
  let openingTl = null;
  function setupOpening() {
    document.documentElement.classList.add('has-pin');
    const stage = $('#openingStage');
    openingTl = gsap.timeline({
      scrollTrigger: {
        trigger: '#opening', start: 'top top', end: '+=115%', pin: true, scrub: .8,
        // the "Open the invitation" button steps aside as soon as the camera starts moving
        onUpdate: (st) => stage.classList.toggle('is-scrolled', st.progress > .01),
        onLeave: () => { gsap.set('#opening', { visibility: 'hidden' }); dispatchEvent(new Event('opening:leave')); },
        onEnterBack: () => { gsap.set('#opening', { visibility: 'visible' }); dispatchEvent(new Event('opening:back')); },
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
      else scrollTo({ top: target, behavior: 'smooth' });
    },
  };
}
