import { sound } from './sound.js';
import { sparkBurst } from './fx.js';

export function initInstrument() {
  const photo = document.getElementById('strings');
  const reprise = document.getElementById('reprise');

  function refresh() {
    reprise.disabled = !sound.enabled;
  }
  refresh();
  document.getElementById('soundBtn').addEventListener('click', refresh);

  photo.addEventListener('click', () => {
    if (!sound.enabled) return;
    sound.photo();
    const rect = photo.getBoundingClientRect();
    sparkBurst(rect.left + rect.width / 2, rect.top + rect.height * .66, 10);
  });
  reprise.addEventListener('click', () => {
    if (!sound.reprise()) return;
    const rect = reprise.getBoundingClientRect();
    sparkBurst(rect.left + rect.width / 2, rect.top + rect.height / 3, 14);
  });
}
