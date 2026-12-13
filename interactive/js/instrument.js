import { sound } from './sound.js';
import { sparkBurst } from './fx.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = value => Math.max(0, Math.min(1, value));

export function initInstrument() {
  const photo = document.getElementById('strings');
  const reprise = document.getElementById('reprise');
  const label = document.getElementById('repriseText');
  const mono = document.getElementById('footerMono');
  const count = sound.strings;
  const strings = Array.from({length: count}, (_, index) => {
    const string = document.createElement('i');
    string.style.left = ((index + .5) / count * 100) + '%';
    photo.append(string);
    return string;
  });

  function refresh() {
    reprise.disabled = !sound.enabled;
    label.textContent = sound.remembered ? 'Play your melody' : 'Play our wedding date';
    reprise.setAttribute('aria-label', label.textContent);
  }
  refresh();
  document.getElementById('soundBtn').addEventListener('click', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);

  let position = 4;
  function strike(index, height, direction, box) {
    if (!sound.pluck(index, height)) return;
    position = index;
    refresh();
    if (reduced) return;
    const string = strings[index];
    string.style.setProperty('--touch', (height * 100) + '%');
    string.getAnimations().forEach(a => a.cancel());
    string.animate([
      { opacity: .94, transform: 'translateX(' + direction * 4 + 'px)' },
      { opacity: .52, transform: 'translateX(' + direction * -2 + 'px)', offset: .14 },
      { opacity: 0, transform: 'translateX(0)' }
    ], { duration: 810, easing: 'ease-out' });
    sparkBurst(box.left + (index + .5) * box.width / count, box.top + height * box.height, 6);
  }

  // Wait for horizontal intent. The browser retains native vertical scrolling
  // and pinch zoom, and cancels our pointer when the guest swipes vertically.
  let drag;
  photo.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !sound.enabled) return;
    sound.unlock();
    photo.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, box: photo.getBoundingClientRect(), lane: null };
  });
  function playAt(event) {
    const { box } = drag;
    const laneAt = x => Math.min(count - 1, Math.floor(clamp((x - box.left) / box.width) * count));
    const lane = laneAt(event.clientX);
    if (lane === drag.lane) return;
    const from = drag.lane ?? laneAt(drag.x);
    const direction = Math.sign(lane - from);
    const height = clamp((event.clientY - box.top) / box.height);
    // A fast flick can skip several lanes between pointer events.
    if (drag.lane === null) strike(from, height, direction, box);
    const steps = Math.min(4, Math.abs(lane - from));
    for (let i = 1; i <= steps; i++) {
      strike(Math.round(from + (lane - from) * i / steps), height, direction, box);
    }
    drag.lane = lane;
  }
  photo.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.lane === null) {
      const dx = Math.abs(event.clientX - drag.x);
      const dy = Math.abs(event.clientY - drag.y);
      if (dy > 9 && dy > dx) { drag = null; return; }
      if (dx < 7) return;
    }
    playAt(event);
  });
  photo.addEventListener('pointerup', event => {
    if (drag && event.pointerId === drag.id) { playAt(event); drag = null; }
  });
  photo.addEventListener('lostpointercapture', () => { drag = null; });
  photo.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    sound.unlock();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    strike((position + step + count) % count, .55, step, photo.getBoundingClientRect());
  });
  photo.addEventListener('click', event => {
    if (event.detail !== 0) return; // keyboard or assistive click
    sound.unlock();
    strike(position, .55, 0, photo.getBoundingClientRect());
  });

  reprise.addEventListener('click', () => {
    sound.replay(pan => {
      if (reduced) return;
      const box = mono.getBoundingClientRect();
      sparkBurst(box.left + box.width * (.5 + pan * .66), box.top + box.height / 2, 10);
      mono.animate([{filter: 'drop-shadow(0 0 10px #ffcb6b)'}, {filter: 'drop-shadow(0 0 0 transparent)'}], { duration: 620 });
    }, refresh);
  });
}
