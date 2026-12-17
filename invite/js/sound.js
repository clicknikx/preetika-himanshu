import { bank, timing } from './passages.js';

const preference = 'ph-chanakya-sound';
let enabled = true;
try { enabled = localStorage.getItem(preference) !== 'off'; } catch { /* private browsing */ }

let context, master, accent, echo, buffer, decoding, current, opening;
const audible = () => enabled && context?.state === 'running' && current;

async function prepare() {
  if (!enabled || decoding || buffer) return;
  decoding = true;
  try {
    const response = await fetch(bank);
    if (!response.ok) return;
    const decoder = context || new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 32000);
    buffer = await decoder.decodeAudioData(await response.arrayBuffer());
    startOpening();
  } catch { /* The pictures remain usable if audio cannot be decoded. */ }
  finally { decoding = false; }
}

function unlock() {
  if (!enabled) return;
  try {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      master = context.createGain();
      master.connect(context.destination);
      const bed = context.createGain();
      bed.connect(master);
      accent = context.createGain();
      accent.connect(bed);
      const delay = context.createDelay(.5);
      delay.delayTime.value = 60 / 140;
      echo = context.createGain();
      echo.gain.value = 0;
      bed.connect(delay).connect(echo).connect(master);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    prepare();
  } catch { /* Web Audio is unavailable. */ }
}

function playFrom(offset) {
  if (!buffer || !context) return false;
  const at = context.currentTime;
  const fade = current ? 1.05 : .075;
  const source = context.createBufferSource();
  const volume = context.createGain();
  // The end already blends into a quiet passage. Pick up where that blend ends.
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = timing.loopStart;
  source.loopEnd = timing.loopEnd;
  source.connect(volume).connect(accent);
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(1, at + fade);
  source.onended = () => { source.disconnect(); volume.disconnect(); };
  if (current) {
    const previous = current;
    previous.volume.gain.cancelAndHoldAtTime(at);
    previous.volume.gain.linearRampToValueAtTime(0, at + fade);
    previous.source.stop(at + fade + .02);
  }
  source.start(at, offset);
  current = { source, volume };
  return true;
}

function startOpening() {
  if (!opening || current || !enabled || !context) return;
  const elapsed = opening.at == null ? 0 : Math.max(0, context.currentTime - opening.at);
  const available = timing.loopEnd - opening.offset;
  const offset = elapsed < available
    ? opening.offset + elapsed
    : timing.loopStart + (elapsed - available) % (timing.loopEnd - timing.loopStart);
  playFrom(offset);
}

function bell(index) {
  if (!audible()) return;
  const duration = .075;
  const noise = context.createBuffer(1, Math.round(context.sampleRate * duration), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const progress = i / samples.length;
    samples[i] = (Math.random() * 2 - 1) * Math.min(1, progress * 20) * (1 - progress) ** 4;
  }
  const tap = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const volume = context.createGain();
  tap.buffer = noise;
  filter.type = 'bandpass';
  filter.frequency.value = 990 + index * 220;
  volume.gain.value = .045;
  tap.connect(filter).connect(volume).connect(master);
  tap.onended = () => { tap.disconnect(); filter.disconnect(); volume.disconnect(); };
  tap.start();
}

function swell(delay = 0) {
  if (!audible()) return;
  const now = context.currentTime;
  const gain = accent.gain;
  gain.cancelAndHoldAtTime(now);
  gain.linearRampToValueAtTime(1.19, now + delay + .42);
  gain.setTargetAtTime(1, now + delay + .65, .75);
}

export const sound = {
  get enabled() { return enabled; },
  prepare,
  unlock,
  waitForTap() {
    enabled = false;
    opening = { offset: 0 };
  },
  toggle() {
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch { /* private browsing */ }
    if (enabled) {
      unlock();
      startOpening();
    }
    if (master) master.gain.setTargetAtTime(enabled ? 1 : 0, context.currentTime, .04);
  },
  light(short = false) {
    if (current || opening) return;
    opening = { at: context?.currentTime, offset: short ? timing.shortOpening : 0 };
    startOpening();
  },
  flames() {},
  move() {},
  crossing() {},
  names() {},
  crack() {},
  slide() {},
  bell,
  reveal: swell,
  families() {},
  photo() {
    if (!audible()) return;
    const now = context.currentTime;
    echo.gain.cancelAndHoldAtTime(now);
    echo.gain.linearRampToValueAtTime(.18, now + .10);
    echo.gain.setTargetAtTime(0, now + .27, .28);
  },
  reprise() {
    if (!enabled) return false;
    unlock();
    return playFrom(timing.reprise);
  }
};
