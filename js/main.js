import { CONFIG } from './config.js';
import { initFx } from './fx.js';
import { initMotion } from './motion.js';
import { initOpening } from './opening.js';
import { initLazyVideos, initOffscreenPause, initStory, initSecret, initCountdown, initCalendar, initVenue, initFamilies, initShare } from './sections.js';
import { initRSVP } from './rsvp.js';

const run = (fn) => { try { return fn(); } catch (err) { console.error(err); return null; } };

run(() => initFx(document.getElementById('fx')));
// build anything the animations need to measure before the motion layer starts
run(() => initStory(CONFIG.photos));
run(() => initCountdown(CONFIG.weddingStart));
const motion = run(() => initMotion()) || { start() {}, openInvite() { document.getElementById('moments')?.scrollIntoView({ behavior: 'smooth' }); } };
run(() => initOpening(CONFIG, { onUnlock: () => motion.start(), onOpen: () => motion.openInvite() }));
run(() => initLazyVideos());
run(() => initOffscreenPause());
run(() => initSecret());
run(() => initCalendar(CONFIG.events));
run(() => initVenue(CONFIG.venue));
run(() => initFamilies());
run(() => initRSVP(CONFIG.rsvp));
run(() => initShare());
