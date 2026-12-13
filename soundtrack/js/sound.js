// Audio from the first Diya preview. The page starts the loop from a gesture.
const music = 'assets/audio/diya.mp3';
const preference = 'ph-soundtrack-sound';
let ctx, master, bed, echo, track, loading, suspendTimer;
let enabled = true;
try { enabled = localStorage.getItem(preference) !== 'off'; } catch { /* private browsing */ }

function sync() {
  if (!ctx) return;
  clearTimeout(suspendTimer);
  const play = enabled && !document.hidden;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setTargetAtTime(play ? 1 : 0, t, play ? .045 : .009);
  if (play) {
    ctx.resume().catch(() => {});
  } else {
    suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 65);
  }
}

document.addEventListener('visibilitychange', sync);
window.addEventListener('pagehide', () => ctx?.suspend().catch(() => {}));
window.addEventListener('pageshow', sync);

async function startMusic() {
  if (loading || track) return;
  loading = true;
  try {
    const response = await fetch(music);
    if (!response.ok) throw new Error('Audio unavailable');
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(bed);
    source.start();
    track = source;
  } catch (err) {
    console.warn('Could not play invitation music', err);
  } finally { loading = false; }
}

function unlock() {
  if (!enabled || document.hidden) return;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return; }
    master = ctx.createGain();
    master.connect(ctx.destination);
    bed = ctx.createGain();
    bed.gain.value = .5;
    bed.connect(master);
    echo = ctx.createDelay();
    echo.delayTime.value = 2.5 / 6;
    const reflection = ctx.createGain();
    reflection.gain.value = .16;
    echo.connect(reflection).connect(master);
  }
  sync();
  startMusic();
}

function soften() {
  const t = ctx.currentTime;
  bed.gain.cancelScheduledValues(t);
  bed.gain.setTargetAtTime(.29, t, .055);
  bed.gain.setTargetAtTime(.5, t + .68, .44);
}

function ring(semitones, delay, volume, length = 2.8) {
  const t = ctx.currentTime + delay + .01;
  const hz = 293.664768 * 2 ** (semitones / 12);
  for (const [ratio, weight, decay] of [[1,1,1],[1.003,.36,.9],[2.006,.31,.7],[2.99,.17,.48],[4.2,.055,.3]]) {
    const tone = ctx.createOscillator(), env = ctx.createGain();
    tone.frequency.value = hz * ratio;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume * weight, t + .009);
    env.gain.exponentialRampToValueAtTime(.00001, t + length * decay);
    tone.connect(env).connect(master);
    env.connect(echo);
    tone.start(t);
    tone.stop(t + length * decay + .02);
  }
}

function rustle(seconds, hz, level, attack, delay = 0) {
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = ctx.createGain();
  const t = ctx.currentTime + delay;
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = hz;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + attack);
  env.gain.exponentialRampToValueAtTime(.00001, t + seconds);
  src.connect(filter).connect(env).connect(master);
  src.start(t);
}

function audible() { return ctx && enabled && !document.hidden; }

export const sound = {
  get enabled() { return enabled; },
  // The same invitation scenes also support a scroll-driven piano edition.
  prepare() {},
  move() {},
  crossing() {},
  flames() {},
  waitForTap() { enabled = false; },
  unlock,
  toggle() {
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch { /* private browsing */ }
    if (enabled) unlock();
    else sync();
  },
  light() {
    unlock();
    if (!audible()) return;
    ring(0, 0, .078, 4);
    rustle(1.7, 740, .047, .45);
  },
  names() {
    if (!audible()) return;
    ring(12, 0, .052);
    ring(19, .28, .027);
    ring(24, .57, .015);
  },
  crack() {
    if (!audible()) return;
    rustle(.064, 2200, .125, .003);
    rustle(.14, 850, .095, .003, .035);
  },
  slide() {
    if (audible()) rustle(.65, 1350, .023, .16);
  },
  bell(step) {
    if (!audible()) return;
    soften();
    ring([12,16,19][step], 0, .064);
  },
  reveal(delay = 0) {
    if (!audible()) return;
    soften();
    [0,7,12,16,19,24].forEach((pitch, i) => ring(pitch, delay + i * .13, .072 * .83 ** i, 3.6));
  },
  families() {
    if (!audible()) return;
    ring(7, 0, .058, 4);
    ring(12, .22, .046, 4);
  }
};
