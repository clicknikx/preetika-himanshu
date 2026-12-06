// RSVP form + "little wishes" that float up as lanterns.
// Replies go to a Google Sheet (CONFIG.rsvp.endpoint), or WhatsApp (CONFIG.rsvp.whatsapp),
// and are always remembered in the guest's own browser so their lantern appears straight away.
import { petalBurst } from './fx.js';

const STORE = 'ph-rsvp';
const $ = (s) => document.querySelector(s);
const readLocal = () => { try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; } };
const saveLocal = (entry) => { try { localStorage.setItem(STORE, JSON.stringify([...readLocal(), entry].slice(-20))); } catch { /* ignore */ } };

export function initRSVP(cfg) {
  const form = $('#rsvpForm');
  const status = $('#rsvpStatus');
  const thanks = $('#rsvpThanks');
  const thanksText = $('#rsvpThanksText');
  const guestsField = $('#guestsField');
  const guestsOut = $('#guestsOut');
  const guestsInput = form.elements.guests;
  const namesInput = form.elements.names;
  const sky = $('#wishSky');
  const layer = $('#wishLayer');
  const empty = $('#wishEmpty');

  guestsField.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const n = Math.min(12, Math.max(1, Number(guestsInput.value) + Number(b.dataset.step)));
    guestsInput.value = String(n);
    guestsOut.textContent = String(n);
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'attending') guestsField.classList.toggle('is-hidden', e.target.value === 'no');
  });
  namesInput.addEventListener('input', () => namesInput.closest('.field').classList.remove('is-invalid'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const names = namesInput.value.trim();
    if (!names) {
      namesInput.closest('.field').classList.add('is-invalid');
      status.textContent = 'Please tell us your name(s).';
      namesInput.focus();
      return;
    }
    const attending = form.elements.attending.value;
    const entry = {
      names,
      attending,
      guests: attending === 'yes' ? Number(guestsInput.value) : 0,
      wish: form.elements.wish.value.trim(),
      sentAt: new Date().toISOString(),
    };
    const btn = form.querySelector('[type=submit]');

    // WhatsApp must open synchronously inside the tap, before any await.
    if (!cfg.endpoint && cfg.whatsapp) {
      const lines = [
        `RSVP for Preetika & Himanshu's wedding`,
        `Name(s): ${entry.names}`,
        attending === 'yes' ? `Joyfully attending · ${entry.guests} ${entry.guests === 1 ? 'guest' : 'guests'}` : 'Sending love from afar',
        entry.wish ? `Little wish: ${entry.wish}` : '',
      ].filter(Boolean);
      const url = `https://wa.me/${cfg.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(lines.join('\n'))}`;
      if (!window.open(url, '_blank', 'noopener')) location.href = url;
    }

    btn.disabled = true;
    status.textContent = 'Sending with love…';
    try {
      if (cfg.endpoint) {
        // text/plain keeps this a "simple" request (no CORS preflight); the Apps Script parses the JSON.
        await fetch(cfg.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(entry) });
      }
      saveLocal(entry);
      showThanks(entry);
      const r = btn.getBoundingClientRect();
      petalBurst({ x: r.left + r.width / 2, y: r.top, count: 30, kind: 'rose' });
      if (entry.wish) {
        const w = { name: entry.names, wish: entry.wish };
        wishes.unshift(w);
        next = 1;
        release(w, true);
        schedule(interval());
      }
    } catch {
      status.textContent = 'Something went wrong. Please try again in a moment.';
    } finally {
      btn.disabled = false;
    }
  });

  $('#rsvpAgain').addEventListener('click', () => {
    form.reset();
    guestsInput.value = '2';
    guestsOut.textContent = '2';
    guestsField.classList.remove('is-hidden');
    status.textContent = '';
    thanks.hidden = true;
    form.hidden = false;
    namesInput.focus();
  });

  function showThanks(entry) {
    const first = entry.names.split(/\s*(?:&|and|,)\s*/i)[0];
    thanksText.textContent = entry.attending === 'yes'
      ? `We can't wait to celebrate with you, ${first}.`
      : `We'll miss you, ${first}, and we'll feel your love from afar.`;
    form.hidden = true;
    thanks.hidden = false;
    thanks.focus({ preventScroll: true });
  }

  // ---------- little wishes ----------
  let wishes = [];
  let next = 0, side = 0, timer = 0, visible = false;

  function release(w, mine = false) {
    const el = document.createElement('div');
    el.className = mine ? 'wish wish--mine' : 'wish';
    const img = new Image();
    img.src = 'assets/img/lan.webp';
    img.alt = '';
    const p = document.createElement('p');
    p.textContent = `“${w.wish}”`;
    const who = document.createElement('small');
    who.textContent = w.name;
    el.append(img, p, who);
    side = 1 - side;
    el.style.left = `${(side ? 50 : 4) + Math.random() * 6}%`;
    el.style.setProperty('--dur', `${14 + Math.random() * 4}s`);
    el.addEventListener('animationend', (ev) => { if (ev.animationName === 'rise') el.remove(); });
    layer.append(el);
    empty.classList.add('is-hidden');
  }
  // Few wishes → fewer, slower lanterns, so the same wish never crowds the sky.
  const interval = () => Math.max(4600, 15000 / Math.max(1, wishes.length));
  function schedule(delay) {
    clearTimeout(timer);
    if (visible && wishes.length) timer = setTimeout(cycle, delay);
  }
  function cycle() {
    if (!visible || !wishes.length) return;
    release(wishes[next % wishes.length]);
    next++;
    schedule(interval());
  }
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) schedule(500); else clearTimeout(timer);
  }, { threshold: .25 }).observe(sky);

  (async () => {
    let list = [];
    if (cfg.endpoint) {
      try {
        const res = await fetch(`${cfg.endpoint}?action=wishes`);
        const json = await res.json();
        if (json && Array.isArray(json.wishes)) list = json.wishes.filter((w) => w && w.wish);
      } catch { /* offline or not deployed yet */ }
    }
    const seen = new Set(list.map((w) => `${w.name}|${w.wish}`));
    for (const x of readLocal()) {
      if (x.wish && !seen.has(`${x.names}|${x.wish}`)) list.push({ name: x.names, wish: x.wish });
    }
    wishes = list.concat(wishes.filter((w) => !list.some((l) => l.name === w.name && l.wish === w.wish)));
    if (wishes.length) { empty.classList.add('is-hidden'); schedule(300); }
  })();
}
