// One overlay canvas for all the little life on the page:
// drifting gold motes, petal bursts/showers, and gold sparks wherever a guest taps.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPRITES = Array.from({ length: 16 }, (_, i) => `assets/petals/p${String(i + 1).padStart(2, '0')}.webp`);
let canvas, ctx, W = 0, H = 0, sprites = null;
const petals = [], sparks = [], motes = [];

function loadSprites() {
  if (!sprites) sprites = SPRITES.map((src) => { const im = new Image(); im.src = src; return im; });
  return sprites;
}
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
function newMote(m = {}, anywhere = true) {
  return Object.assign(m, { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 8, r: Math.random() * 1.4 + .4, vy: -(Math.random() * .25 + .06), vx: (Math.random() - .5) * .12, t: Math.random() * 6.28, ts: Math.random() * .025 + .008 });
}

export function initFx(el) {
  canvas = el; ctx = el.getContext('2d');
  resize();
  addEventListener('resize', resize);
  if (reduceMotion) return;
  const n = innerWidth > 900 ? 34 : 20;
  for (let i = 0; i < n; i++) motes.push(newMote());
  // gold sparks wherever a guest taps
  addEventListener('pointerdown', (e) => sparkBurst(e.clientX, e.clientY, 14), { passive: true });
  requestAnimationFrame(loop);
}

export function sparkBurst(x, y, count = 14) {
  if (reduceMotion) return;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * 3.2 + 1.2;
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, r: Math.random() * 1.8 + .8 });
  }
}

// kind: 'all' | 'marigold' (1–8) | 'rose' (9–16)
export function petalBurst({ x = innerWidth / 2, y = innerHeight / 2, count = 34, kind = 'all', shower = false } = {}) {
  if (reduceMotion || !ctx) return;
  const imgs = loadSprites();
  for (let i = 0; i < count; i++) {
    const idx = kind === 'marigold' ? Math.floor(Math.random() * 8) : kind === 'rose' ? 8 + Math.floor(Math.random() * 8) : Math.floor(Math.random() * 16);
    const size = 16 + Math.random() * 18;
    if (shower) petals.push({ img: imgs[idx], x: Math.random() * W, y: -30 - Math.random() * H * .5, vx: (Math.random() - .5) * .8, vy: Math.random() * .8 + .6, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .05, sway: Math.random() * 6.28, size });
    else {
      const a = Math.random() * Math.PI * 2, s = Math.random() * 7 + 3;
      petals.push({ img: imgs[idx], x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 5, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .16, sway: Math.random() * 6.28, size });
    }
  }
}

function loop() {
  ctx.clearRect(0, 0, W, H);
  // motes
  ctx.fillStyle = '#F3DFA2';
  for (const m of motes) {
    m.x += m.vx; m.y += m.vy; m.t += m.ts;
    if (m.y < -8) newMote(m, false);
    const a = .25 + .6 * Math.abs(Math.sin(m.t));
    ctx.globalAlpha = a * .7; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = a * .12; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 4, 0, 6.283); ctx.fill();
  }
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
    if (p.y > H + 50 || p.x < -80 || p.x > W + 80) { petals.splice(i, 1); continue; }
    if (!p.img.complete || !p.img.naturalWidth) continue;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, .55 + .45 * Math.abs(Math.sin(p.sway * .8)));
    ctx.globalAlpha = Math.max(0, Math.min(1, (H + 40 - p.y) / 140));
    ctx.drawImage(p.img, -p.size / 2, -p.size * .37, p.size, p.size * .745);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(loop);
}
