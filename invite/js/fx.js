// The little life on the page:
// - drifting gold motes: plain CSS-animated dots that the GPU moves by itself (nothing is redrawn per frame)
// - petal bursts/showers and gold sparks wherever a guest taps: one overlay canvas that only runs while
//   something is actually flying, then goes to sleep
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPRITES = Array.from({ length: 16 }, (_, i) => `assets/petals/p${String(i + 1).padStart(2, '0')}.webp`);
let canvas, ctx, W = 0, H = 0, D = 1, sprites = null, running = false;
const petals = [], sparks = [];

function loadSprites() {
  if (!sprites) sprites = SPRITES.map((src) => { const im = new Image(); im.src = src; return im; });
  return sprites;
}

// Phones resize the viewport whenever the address bar slides in or out while scrolling. Reallocating the
// canvas each time stutters the scroll, so the bitmap is only rebuilt when the width changes or it must grow.
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth;
  const h = w !== W ? innerHeight : Math.max(innerHeight, H);
  if (w === W && h === H && d === D) return;
  W = w; H = h; D = d;
  canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  canvas.style.height = `${H}px`;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

// Two transparent sheets of soft gold dots drift upward at different speeds (near and far) and glow in turn.
// Each sheet is ONE element with one looping animation: every running CSS animation costs the phone a little
// style work on each scrolling frame, so a handful of elements beats a dot per element.
const SHEET = 900; // px: the dot pattern repeats every SHEET px, so the upward loop is seamless
function initMotes() {
  const layer = document.createElement('div');
  layer.className = 'motes';
  layer.setAttribute('aria-hidden', 'true');
  const per = innerWidth > 900 ? 13 : 8;
  [{ r: [1.3, 2.3], a: .95, rise: 38, glow: 3.2 }, { r: [.9, 1.5], a: .75, rise: 64, glow: 4.6 }].forEach((k) => {
    const dots = [];
    for (let i = 0; i < per; i++) {
      const x = (3 + Math.random() * 94).toFixed(1), y = Math.round(Math.random() * SHEET), r = k.r[0] + Math.random() * (k.r[1] - k.r[0]);
      dots.push(`radial-gradient(circle at ${x}% ${y}px, rgba(255, 241, 194, ${k.a}) 0 ${r.toFixed(1)}px, rgba(243, 223, 162, .16) ${(r * 2).toFixed(1)}px, transparent ${(r * 4.5).toFixed(1)}px)`);
    }
    const sheet = document.createElement('i');
    sheet.style.backgroundImage = dots.join(', ');
    sheet.style.animationDuration = `${k.rise}s, ${k.glow}s`;
    sheet.style.animationDelay = `${(-Math.random() * k.rise).toFixed(1)}s, ${(-Math.random() * k.glow).toFixed(1)}s`;
    layer.append(sheet);
  });
  document.body.append(layer);
}

export function initFx(el) {
  canvas = el; ctx = el.getContext('2d');
  canvas.style.visibility = 'hidden';
  resize();
  addEventListener('resize', resize);
  if (reduceMotion) return;
  initMotes();
  // gold sparks wherever a guest taps; not when a touch turns into a scroll (the browser cancels the pointer
  // then), so swiping through the photos never wakes the canvas
  let down = null;
  addEventListener('pointerdown', (e) => { down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; }, { passive: true });
  addEventListener('pointercancel', () => { down = null; }, { passive: true });
  addEventListener('pointerup', (e) => {
    const tap = down && down.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && e.timeStamp - down.t < 600;
    down = null;
    if (tap) sparkBurst(e.clientX, e.clientY, 14);
  }, { passive: true });
}

function wake() {
  if (running) return;
  running = true;
  canvas.style.visibility = 'visible';
  requestAnimationFrame(loop);
}

export function sparkBurst(x, y, count = 14) {
  if (reduceMotion || !ctx) return;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * 3.2 + 1.2;
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, r: Math.random() * 1.8 + .8 });
  }
  wake();
}

// kind: 'all' | 'marigold' (1–8) | 'rose' (9–16)
export function petalBurst({ x = innerWidth / 2, y = innerHeight / 2, count = 34, kind = 'all', shower = false } = {}) {
  if (reduceMotion || !ctx) return;
  const imgs = loadSprites();
  for (let i = 0; i < count; i++) {
    const idx = kind === 'marigold' ? Math.floor(Math.random() * 8) : kind === 'rose' ? 8 + Math.floor(Math.random() * 8) : Math.floor(Math.random() * 16);
    const size = 16 + Math.random() * 18;
    if (shower) petals.push({ img: imgs[idx], x: Math.random() * W, y: -30 - Math.random() * innerHeight * .5, vx: (Math.random() - .5) * .8, vy: Math.random() * .8 + .6, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .05, sway: Math.random() * 6.28, size });
    else {
      const a = Math.random() * Math.PI * 2, s = Math.random() * 7 + 3;
      petals.push({ img: imgs[idx], x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 5, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .16, sway: Math.random() * 6.28, size });
    }
  }
  wake();
}

function loop() {
  ctx.clearRect(0, 0, W, H);
  const bottom = innerHeight;
  // sparks
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.vx *= .94; s.vy = s.vy * .94 + .06; s.x += s.vx; s.y += s.vy; s.life -= .022;
    if (s.life <= 0) { sparks.splice(i, 1); continue; }
    ctx.globalAlpha = s.life; ctx.fillStyle = '#FFE9A8';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = s.life * .25; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 4, 0, 6.283); ctx.fill();
  }
  // petals
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    p.vx *= .965; p.vy = p.vy * .965 + .05; p.sway += .045;
    p.x += p.vx + Math.sin(p.sway) * .7; p.y += p.vy; p.rot += p.vr;
    if (p.y > bottom + 50 || p.x < -80 || p.x > W + 80) { petals.splice(i, 1); continue; }
    if (!p.img.complete || !p.img.naturalWidth) continue;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, .55 + .45 * Math.abs(Math.sin(p.sway * .8)));
    ctx.globalAlpha = Math.max(0, Math.min(1, (bottom + 40 - p.y) / 140));
    ctx.drawImage(p.img, -p.size / 2, -p.size * .37, p.size, p.size * .745);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (sparks.length || petals.length) requestAnimationFrame(loop);
  else { running = false; ctx.clearRect(0, 0, W, H); canvas.style.visibility = 'hidden'; }
}
