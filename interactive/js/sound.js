// No transport runs in the background. A gesture, a card landing or a film cue
// plays a finite group of notes. All pitches are MIDI numbers, D major.
import { CONFIG } from './config.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
let ctx, output, room, samples, swell, suspendTimer;
let enabled = true;
try { enabled = localStorage.getItem('ph-interactive-sound') !== 'off'; } catch { /* private browsing */ }

let decoding = false;
async function prepare() {
  if (!enabled || decoding || samples) return;
  decoding = true;
  try {
    const response = await fetch(CONFIG.piano);
    if (!response.ok) return;
    const bytes = await response.arrayBuffer();
    // Prepare the first strike while the arch loads, without opening an audio output.
    const decoder = ctx || new OfflineAudioContext(2, 1, 32000);
    samples = await decoder.decodeAudioData(bytes);
  } catch { /* the soft mallet voice still works if an MP3 cannot be decoded */ }
  finally { decoding = false; }
}

// A short stereo room. Reuse one impulse response for the entire visit.
function makeRoom() {
  const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.25), ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      low += .36 * (Math.random() * 2 - 1 - low);
      data[i] = low * Math.min(1, Math.max(0, (t - .022) * 42)) * Math.exp(-3.2 * t);
    }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = ir;
  return convolver;
}

const live = () => enabled && !document.hidden && !!output;
const voices = new Set();
let reprise = null;

function unlock() {
  if (!enabled || document.hidden) return;
  try {
    clearTimeout(suspendTimer);
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!output) {
      output = ctx.createGain();
      output.gain.value = CONFIG.soundLevel;
      output.connect(ctx.destination);
      room ??= makeRoom();
      const wet = ctx.createGain();
      wet.gain.value = .49;
      room.connect(wet).connect(output);
    }
    prepare();
  } catch { /* The invitation also works in a browser without Web Audio. */ }
}

// Discard pending attacks too. A muted or backgrounded guest never returns to
// a queue of notes left over from an animation or the monogram.
function quiet() {
  if (!output) return;
  const old = output;
  output = swell = reprise = null;
  room.disconnect();
  old.gain.setTargetAtTime(0, ctx.currentTime, .008);
  for (const voice of voices) voice.stop(ctx.currentTime + .05);
  voices.clear();
  setTimeout(() => old.disconnect(), 60);
  suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 75);
}
document.addEventListener('visibilitychange', () => document.hidden ? quiet() : unlockIfStarted());
window.addEventListener('pagehide', quiet);
window.addEventListener('pageshow', unlockIfStarted);
function unlockIfStarted() { if (ctx && enabled && !output) unlock(); }

function play(source, bus, at, duration, offset = 0) {
  source.connect(bus);
  voices.add(source);
  source.onended = () => { voices.delete(source); source.disconnect(); };
  if (source.buffer) source.start(at, offset);
  else source.start(at);
  source.stop(at + duration);
}

// Each four-second region contains a real piano strike, a tritone apart.
// Take the closest recording and transpose by at most three semitones.
function note(key, strength, delay = 0, pan = 0, length = 2.7, destination = output, bowed = false) {
  if (!live() || voices.size > 40) return;
  const at = ctx.currentTime + .008 + delay;
  const amp = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = bowed ? 970 : 1250 + strength * 5500;
  filter.Q.value = .25;
  filter.connect(amp);
  let end = amp;
  if (pan && ctx.createStereoPanner) {
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    end = amp.connect(stereo);
  }
  end.connect(destination);
  if (destination === output) end.connect(room);

  const gain = amp.gain;
  gain.setValueAtTime(0, at);
  if (samples) {
    const index = clamp(Math.round((key - 45) / 6), 0, 6);
    const ratio = 2 ** ((key - 45 - 6 * index) / 12);
    const source = ctx.createBufferSource();
    source.buffer = samples;
    source.playbackRate.value = ratio;
    const skip = bowed ? .17 : 0;
    length = Math.min(length, (3.95 - skip) / ratio);
    gain.linearRampToValueAtTime(strength, at + (bowed ? .16 : .007));
    gain.setTargetAtTime(0, at + length * .48, length * .105);
    gain.linearRampToValueAtTime(0, at + length);
    play(source, filter, at, length, index * 4 + skip);
  } else {
    // Warm, transient-only fallback on a slow connection.
    const mallet = ctx.createOscillator();
    mallet.frequency.value = 440 * 2 ** ((key - 69) / 12);
    gain.linearRampToValueAtTime(strength * .3, at + (bowed ? .16 : .017));
    gain.exponentialRampToValueAtTime(.00001, at + length);
    play(mallet, filter, at, length);
  }
}

// The scroll opens a volume envelope over the resonance of the piano strings.
// Its release lives on the audio clock, so silence doesn't depend on a scrollend event.
let lastMove = -10, previous = -10, previousKey;
function move(keys, velocity) {
  if (!live()) return;
  const t = ctx.currentTime;
  if (t - lastMove < .032) return;
  const speed = Math.abs(velocity) / Math.max(innerHeight, 1);
  if (speed < .045) return;
  lastMove = t;
  if (!swell || t - swell.at > 2.35 || (swell.bass !== keys[0] && t - swell.at > .32)) {
    const volume = ctx.createGain();
    volume.gain.value = 0;
    volume.connect(output);
    volume.connect(room);
    swell = { volume, bass: keys[0], at: t };
    keys.forEach((key, i) => note(key, .33 - i * .055, 0, (i - 1) * .33, 3, volume, true));
  }
  const g = swell.volume.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(.17 + Math.min(.53, speed * .34), t, .065);
  g.setTargetAtTime(0, t + .095, .15);
}

// Crossings are notes on the page. Skip intermediates on a fling, with hysteresis
// around a boundary so scroll bounce cannot become a trill.
function crossing(key, direction, velocity) {
  if (!live()) return;
  const t = ctx.currentTime;
  if (t - previous < (key === previousKey ? 1.2 : .34) || Math.abs(velocity) > innerHeight * 4) return;
  previous = t;
  previousKey = key;
  note(key, direction < 0 ? .19 : .265, 0, direction * .16, 2.2);
}

function paper(level, frequency, duration, attack) {
  if (!live()) return;
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  const buffer = ctx.createBuffer(1, Math.ceil(duration * ctx.sampleRate), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.connect(gain).connect(output);
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + attack);
  gain.gain.exponentialRampToValueAtTime(.00001, t + duration);
  play(source, filter, t, duration);
}

// 31 · 01 · 27 as degrees of D major. Zero is a breath. The leading tone
// returns home when the date is complete.
const date = [[66, 62], [null, 74], [76, 73]];
const memory = [];
const scale = [57, 62, 64, 66, 69, 71, 74, 76, 81];
let lastPluck = -10;

function pluck(index, height) {
  if (!live()) return false;
  const t = ctx.currentTime;
  const strike = Math.max(t, lastPluck + .057);
  if (strike - t > .25) return false;
  const key = scale[index], pan = (index - 4) * .15;
  const velocity = (.22 + .17 * (1 - height)) * (strike - lastPluck < .14 ? .62 : 1);
  note(key, velocity, strike - t, pan);
  memory.push({ key, pan, gap: clamp(strike - lastPluck, .14, .62), velocity });
  if (memory.length > 9) memory.shift();
  lastPluck = strike;
  return true;
}

function replay(pulse, done) {
  unlock();
  if (!live() || reprise) return;
  const id = reprise = {};
  const phrase = memory.length ? memory : date.flat().map(key => ({ key, gap: .39, velocity: .35, pan: 0 }));
  let cursor = 0;
  note(50, .23);
  note(57, .15, .12);
  phrase.forEach(({ key, gap, velocity, pan }, i) => {
    if (i) cursor += gap;
    if (key == null) return;
    note(key, velocity, cursor, pan);
    setTimeout(() => { if (id === reprise) pulse(pan); }, cursor * 1000);
  });
  note(62, .22, cursor + .46);
  note(74, .17, cursor + .55);
  setTimeout(() => {
    if (id !== reprise) return;
    reprise = null;
    done();
  }, (cursor + 1.7) * 1000);
}

export const sound = {
  get enabled() { return enabled; },
  get remembered() { return memory.length > 0; },
  get strings() { return scale.length; },
  prepare, unlock, move, crossing, pluck, replay,
  waitForTap() { enabled = false; },
  toggle() {
    enabled = !enabled;
    try { localStorage.setItem('ph-interactive-sound', enabled ? 'on' : 'off'); } catch { /* private browsing */ }
    if (enabled) { unlock(); note(69, .18); }
    else quiet();
  },
  light() {
    unlock();
    note(50, .33, 0, -.12, 3.5);
    note(57, .21, .18, .2);
    paper(.037, 590, 1.28, .27);
  },
  flames() {
    note(62, .24, 0, -.35);
    note(69, .19, .43, .34);
    note(76, .125, 1.14);
  },
  names() {
    note(47, .23, 0, 0, 3.3);
    note(66, .34, .08, -.26);
    note(62, .25, .69, .24);
  },
  crack() { paper(.033, 1380, .093, .006); },
  slide() { paper(.006, 850, .46, .12); },
  bell(index) {
    date[index].forEach((key, i) => { if (key !== null) note(key, i ? .2 : .25, i * .32, (index - 1) * .35); });
  },
  reveal(delay = 0) {
    note(50, .29, delay, 0, 3.3);
    note(57, .2, delay + .09, -.24);
    note(66, .24, delay + .17, .24);
    note(74, .23, delay + .33, 0, 3.2);
  },
  families() {
    note(57, .22, 0, -.55);
    note(66, .22, .12, .55);
    note(62, .25, .44);
  }
};
