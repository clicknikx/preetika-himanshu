// One shared on/off switch for every sound on the page (opening video, sparkle, two flames, music).
const listeners = new Set();
let enabled = true;
try { enabled = localStorage.getItem('ph-sound') !== 'off'; } catch { /* storage blocked: default on */ }

export const sound = {
  get enabled() { return enabled; },
  set(on) {
    enabled = Boolean(on);
    try { localStorage.setItem('ph-sound', enabled ? 'on' : 'off'); } catch { /* ignore */ }
    listeners.forEach((fn) => fn(enabled));
  },
  toggle() { this.set(!enabled); },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

// Play a media element with sound when allowed, falling back to muted playback.
export function playWithSound(el) {
  el.muted = !enabled;
  const p = el.play();
  if (!p) return Promise.resolve();
  return p.catch(() => { el.muted = true; return el.play().catch(() => {}); });
}
