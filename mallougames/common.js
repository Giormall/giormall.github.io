// Κοινός κώδικας για το μενού και τα παιχνίδια για δύο: ξύλινες υφές, ήχος, αποθήκευση,
// και το «πλαίσιο» ενός παιχνιδιού με σειρά (παίκτες, σκορ, νίκες, αντίπαλος-κινητό).
(() => {
'use strict';

// Όταν γυρνάς πίσω με σύρσιμο, το iPhone δείχνει τη σελίδα όπως την είχε «παγώσει»: παλιά σκορ, παλιά ονόματα, κομμένη σύνδεση.
// Τη φορτώνουμε ξανά, αφού ό,τι χρειάζεται είναι αποθηκευμένο.
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
// Android: σε μερικά κινητά η σελίδα παίρνει όλο το ύψος της οθόνης, ενώ από πάνω κάθεται η μπάρα με το ρολόι.
// Τότε το κάτω μέρος (πληκτρολόγιο, κουμπιά) πέφτει έξω από την οθόνη. Αν το δούμε, μαζεύουμε τη σελίδα.
(() => {
  if (!/Android/i.test(navigator.userAgent)) return;
  const R = document.documentElement; let last = -1;
  const fit = () => {
    let cut = 0;
    try {
      const full = !!document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches, ih = window.innerHeight, a = document.activeElement;
      const typing = a && /^(INPUT|TEXTAREA)$/.test(a.tagName);
      if (!full && screen.height > 300 && ih >= screen.height - 1) cut = 56;
      const vv = window.visualViewport;
      if (vv && !typing && Math.abs(vv.scale - 1) < 0.01 && ih - vv.height > 8 && ih - vv.height < 130) cut = Math.max(cut, Math.ceil(ih - vv.height));
      if (cut === last) return; last = cut;
      if (cut) { R.style.setProperty('--appB', cut + 'px'); R.style.setProperty('--appH', (ih - cut) + 'px'); } else { R.style.removeProperty('--appB'); R.style.removeProperty('--appH'); }
    } catch (e) {}
  };
  fit(); ['resize', 'orientationchange', 'pageshow'].forEach(t => window.addEventListener(t, () => { last = -1; fit(); }));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  document.addEventListener('focusout', () => setTimeout(fit, 300));
  window.__fit = fit;
})();
document.addEventListener('DOMContentLoaded', () => { if (document.body.classList.contains('game')) document.documentElement.classList.add('ingame'); });
let touched = false; ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, () => { touched = true; }, { capture: true, passive: true }));
// Δίχτυ ασφαλείας: αν μια σελίδα σκάσει την ώρα που ανοίγει, σχεδόν πάντα φταίει κάτι αποθηκευμένο από παλιότερη έκδοση.
// Πρώτα πετάμε μόνο την παρτίδα που είχε μείνει στη μέση (οι ρυθμίσεις και τα σετ μένουν) και ξαναφορτώνουμε.
// Αν σκάσει ξανά, σβήνουμε ό,τι έχει αποθηκεύσει αυτό το παιχνίδι. Ονόματα, σκορ και πρόσωπα δεν τα αγγίζουμε ποτέ.
(() => {
  const t0 = Date.now(), page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '') || 'index', FLAG = 'hub.heal.' + page;
  const mine = k => page === 'index' ? (k === 'hub.menu' || k === 'hub.dice') : (k === 'hub.' + page || k.startsWith('hub.' + page + '.'));
  let booted = false; window.addEventListener('load', () => setTimeout(() => { booted = true; }, 0));   // μόνο λάθη την ώρα που στήνεται η σελίδα, όχι ό,τι τύχει αργότερα
  const heal = () => {
    try {
      if (booted || Date.now() - t0 > 3000 || touched) return; const n = +(sessionStorage.getItem(FLAG) || 0); if (n >= 2) return;
      const keys = Object.keys(localStorage).filter(mine); if (!keys.length) return;
      keys.forEach(k => {
        let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) {}
        if (n === 0 && v && typeof v === 'object' && !Array.isArray(v) && ['g', 's', 'hg', 'me'].some(x => x in v)) { ['g', 's', 'hg', 'me'].forEach(x => { delete v[x]; }); localStorage.setItem(k, JSON.stringify(v)); }
        else localStorage.removeItem(k);
      });
      sessionStorage.setItem(FLAG, String(n + 1)); window.__healing = true; location.reload();
    } catch (e) {}
  };
  window.addEventListener('error', e => { if (!e || !e.filename || e.filename.indexOf(location.origin) === 0) heal(); });
  setTimeout(() => { try { if (!window.__healing) sessionStorage.removeItem(FLAG); } catch (e) {} }, 6000);
})();
// Στο iPhone, όταν κλείνει το πληκτρολόγιο η σελίδα μένει μερικές φορές σπρωγμένη προς τα πάνω και τα κουμπιά δεν πατιούνται εκεί που φαίνονται
document.addEventListener('focusout', e => {
  if (!e.target || !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !document.body.classList.contains('game')) return;
  setTimeout(() => { const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA)$/.test(a.tagName)) window.scrollTo(0, 0); }, 80);
});

const root = document.documentElement;

/* ---------- Ξύλο (φτιάχνεται στον κώδικα, καμία εικόνα) ---------- */
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function woodTexture(w, h, o) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = o.base; x.fillRect(0, 0, w, h);
  const across = o.vertical ? w : h, along = o.vertical ? h : w;
  const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
  for (let i = 0; i < o.bands; i++) {
    const bw = 12 + Math.random() * 40, p = bw + Math.random() * (across - 2 * bw);
    const g = o.vertical ? x.createLinearGradient(p - bw, 0, p + bw, 0) : x.createLinearGradient(0, p - bw, 0, p + bw);
    const col = Math.random() < .55 ? o.dark : o.light;
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(.5, rgba(col, .1 + Math.random() * .12)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < o.lines; i++) {
    const p = 3 + Math.random() * (across - 6), ph = Math.random() * 6.283;
    const amp = o.amp * (.3 + Math.random()), fr = 2 * Math.PI / along * (1 + ((Math.random() * 3) | 0));
    x.strokeStyle = rgba(Math.random() < .72 ? o.dark : o.light, .05 + Math.random() * .2);
    x.lineWidth = .5 + Math.random() * 1.7;
    x.beginPath();
    for (let t = 0; t <= along; t += 4) {
      const off = p + Math.sin(t * fr + ph) * amp;
      if (o.vertical) { if (t) x.lineTo(off, t); else x.moveTo(off, t); }
      else { if (t) x.lineTo(t, off); else x.moveTo(t, off); }
    }
    x.stroke();
  }
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * o.noise; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(img, 0, 0);
  return `url(${c.toDataURL('image/jpeg', .88)})`;
}
try {
  root.style.setProperty('--wbg', woodTexture(480, 960, { base: '#9a5d33', dark: '#6f3c1b', light: '#c48552', vertical: true, bands: 26, lines: 170, amp: 5, noise: 10 }));
  root.style.setProperty('--wdark', woodTexture(512, 512, { base: '#331a0b', dark: '#1b0c04', light: '#4d2812', vertical: true, bands: 18, lines: 120, amp: 4, noise: 8 }));
  root.style.setProperty('--wblock', woodTexture(96, 96, { base: '#e2a86b', dark: '#c48a52', light: '#f2c98f', vertical: false, bands: 5, lines: 22, amp: 1.5, noise: 6 }));
} catch (e) {}

/* ---------- Αποθήκευση ---------- */
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  raw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
};

/* ---------- Ήχος & δόνηση (ίδια ρύθμιση με τα Τουβλάκια) ---------- */
const sound = {
  get on() { return store.raw('onyx.sound') !== '0'; },
  set on(v) { try { localStorage.setItem('onyx.sound', v ? '1' : '0'); } catch (e) {} },
};
let AC = null;
function ac() {
  if (!sound.on) return null;
  try {
    if (!AC) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AC = new C();
    }
    if (AC.state !== 'running') { const r = AC.resume(); if (r && r.catch) r.catch(() => {}); }   // το iPhone το αφήνει «interrupted» μετά από κλήση ή όταν γυρνάς στην εφαρμογή
  } catch (e) { return null; }
  return AC;
}
function tone(f, d, o = {}) {
  const a = ac(); if (!a) return;
  try {
    const t = a.currentTime + (o.at || 0), osc = a.createOscillator(), g = a.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.1, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(a.destination);
    osc.start(t); osc.stop(t + d + 0.03);
  } catch (e) {}
}
const sfx = {
  tap() { tone(900, .04, { type: 'triangle', vol: .04 }); },
  place() { tone(330, .07, { type: 'triangle', vol: .2, to: 180 }); tone(160, .09, { vol: .18, to: 90 }); },
  good() { [659.25, 783.99, 1046.5].forEach((f, i) => tone(f, .2, { type: 'triangle', vol: .07, at: i * .06 })); },
  win() { party(); [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, .3, { type: 'triangle', vol: .08, at: i * .09 })); },
  lose() { [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, .34, { type: 'triangle', vol: .07, at: i * .15 })); },
  draw() { [440, 440].forEach((f, i) => tone(f, .25, { type: 'triangle', vol: .06, at: i * .22 })); },
};
// Κομφετί από ξύλινα ροκανίδια και χρυσά κομματάκια, σε κάθε νίκη
function party() {
  try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) {}
  const old = document.querySelector('.cf'); if (old) old.remove();
  const box = document.createElement('div'), cols = ['#ffd256', '#f6d79b', '#e3a96c', '#b0723f', '#de4b31', '#7fae3f', '#fff3d6']; box.className = 'cf'; box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i'), s = p.style; s.left = (Math.random() * 100).toFixed(1) + '%'; s.background = cols[i % cols.length];
    s.setProperty('--dx', ((Math.random() * 120 - 60) | 0) + 'px'); s.setProperty('--rot', ((Math.random() * 900 - 450) | 0) + 'deg');
    s.animationDuration = (1.6 + Math.random() * 1.4).toFixed(2) + 's'; s.animationDelay = (Math.random() * .5).toFixed(2) + 's';
    if (i % 5 === 0) { s.borderRadius = '50%'; s.width = s.height = '9px'; }
    box.appendChild(p);
  }
  document.body.appendChild(box); setTimeout(() => box.remove(), 3800);
}
const hapEl = (() => {
  try {
    const l = document.createElement('label');
    l.setAttribute('aria-hidden', 'true');
    l.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1;
    l.appendChild(i); (document.body || root).appendChild(l); return l;
  } catch (e) { return null; }
})();
function haptic() { try { if (navigator.vibrate) navigator.vibrate(10); else if (hapEl) hapEl.click(); } catch (e) {} }

document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());

const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.35-5.65"/><path d="M20 4v5h-5"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="#4a230b"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18 6.5a8 8 0 0 1 0 11"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="#4a230b"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
};

/* ---------- Παίκτες: το όνομά σου, η παρέα σου, και το σκορ με τον καθένα ----------
   hub.people = { me, friends: [όνομα...], opp }   ·   hub.vs = { φίλος: { παιχνίδι: [νίκες μου, νίκες του, ισοπαλίες] } } */
const NAME_MAX = 12;
const cleanName = (v, max) => Array.from(String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim()).slice(0, max || NAME_MAX).join('').trim();
const sameName = (a, b) => a.toLocaleUpperCase('el') === b.toLocaleUpperCase('el');
const generic = n => /^Παίκτης \d$/.test(n) || n === 'Εσύ' || n === 'Κινητό';
const say = {                                          // ουδέτερη διατύπωση για ονόματα (δεν ξέρουμε αν είναι «ο» ή «η»)
  turn: n => generic(n) ? 'Παίζει ο ' + n : 'Παίζει: ' + n,
  win: n => generic(n) ? 'Νίκησε ο ' + n + '!' : 'Νίκη: ' + n + '!',
  give: n => generic(n) ? 'Δώσε το κινητό στον ' + n : 'Δώσε το κινητό: ' + n,
  iam: n => generic(n) ? 'Είμαι ο ' + n : 'Το πήρα · ' + n,
  the: n => generic(n) ? 'Ο ' + n : n,                 // αρχή πρότασης
  to: n => generic(n) ? 'ο ' + n : n,                  // μέσα σε πρόταση
};
const GAMES2 = { nav: 'Ναυμαχία', kremala: 'Κρεμάλα', ttt: 'Τρίλιζα', c4: 'Σκορ 4', reversi: 'Ριβέρσι', dots: 'Κουκκίδες', duo: 'Τουβλάκια για δύο' };
const people = {
  get() {
    const p = store.get('hub.people', {}) || {};
    const me = cleanName(typeof p.me === 'string' ? p.me : '');
    const friends = [];
    (Array.isArray(p.friends) ? p.friends : []).forEach(f => {
      const n = cleanName(typeof f === 'string' ? f : '');
      if (n && !generic(n) && !(me && sameName(n, me)) && !friends.some(x => sameName(x, n)) && friends.length < 40) friends.push(n);
    });
    return { me: generic(me) ? '' : me, friends, opp: friends.includes(p.opp) ? p.opp : '' };
  },
  set(p) { store.set('hub.people', { me: p.me, friends: p.friends, opp: p.opp }); },
  // Επιστρέφουν '' αν όλα καλά, αλλιώς μήνυμα για τον παίκτη
  setMe(v) {
    const p = people.get(), n = cleanName(v);
    if (n && generic(n)) return 'Διάλεξε άλλο όνομα';
    if (n && p.friends.some(f => sameName(f, n))) return 'Υπάρχει ήδη στην παρέα';
    p.me = n; people.set(p); return '';
  },
  add(v) {
    const p = people.get(), n = cleanName(v);
    if (!n) return 'Γράψε ένα όνομα';
    if (generic(n)) return 'Διάλεξε άλλο όνομα';
    if ((p.me && sameName(p.me, n)) || p.friends.some(f => sameName(f, n))) return 'Υπάρχει ήδη';
    if (p.friends.length >= 40) return 'Γέμισε η λίστα';
    p.friends.push(n); people.set(p); return '';
  },
  addAny(v) { const p = people.get(); return p.me ? people.add(v) : (cleanName(v) ? people.setMe(v) : 'Γράψε ένα όνομα'); },   // το πρώτο όνομα είναι το δικό σου
  remove(n) {
    const p = people.get(); p.friends = p.friends.filter(f => f !== n); if (p.opp === n) p.opp = '';
    people.set(p);
    const v = people.vs(); if (v[n]) { delete v[n]; store.set('hub.vs', v); }
  },
  removeAny(n) { const p = people.get(); if (p.me === n) { p.me = ''; people.set(p); } else people.remove(n); },
  hasScore(n) { return Object.keys(people.vs()[n] || {}).length > 0; },
  choose(n) { const p = people.get(); p.opp = p.friends.includes(n) ? n : ''; people.set(p); },
  pair() { const p = people.get(); return { names: [p.me || 'Παίκτης 1', p.opp || 'Παίκτης 2'], opp: p.opp, me: p.me }; },
  everyone() { const p = people.get(); return (p.me ? [p.me] : []).concat(p.friends); },
  vs() {
    const v = store.get('hub.vs', {}), out = {};
    if (v && typeof v === 'object') for (const f of Object.keys(v)) {
      const g = v[f]; if (!g || typeof g !== 'object') continue;
      out[f] = {};
      for (const k of Object.keys(g)) if (Array.isArray(g[k]) && g[k].length === 3 && g[k].every(x => Number.isInteger(x) && x >= 0)) out[f][k] = g[k];
    }
    return out;
  },
  tally(game) { const o = people.get().opp; if (!o) return null; const t = (people.vs()[o] || {})[game] || [0, 0, 0]; return [t[0], t[1]]; },
  record(game, winner) {                               // winner: 0 = εσύ, 1 = ο αντίπαλος, -1 = ισοπαλία. Επιστρέφει true αν γράφτηκε.
    const o = people.get().opp; if (!o) return false;
    const v = people.vs(); v[o] = v[o] || {}; const t = v[o][game] || [0, 0, 0];
    t[winner === 0 ? 0 : winner === 1 ? 1 : 2]++; v[o][game] = t; store.set('hub.vs', v); return true;
  },
  totals(f) { const g = people.vs()[f] || {}, t = [0, 0, 0]; for (const k of Object.keys(g)) for (let i = 0; i < 3; i++) t[i] += g[k][i]; return t; },
  resetScore(f) { const v = people.vs(); delete v[f]; store.set('hub.vs', v); },
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const nameInput = ph => { const i = el('input', 'inp'); i.type = 'text'; i.maxLength = NAME_MAX; i.placeholder = ph; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocapitalize', 'words'); i.setAttribute('autocorrect', 'off'); i.setAttribute('enterkeyhint', 'done'); return i; };

// Διαγραφή ονόματος από τη λίστα (ρωτάει πρώτα αν είναι το δικό σου ή αν έχετε σκορ)
async function dropName(n) {
  const mine = people.get().me === n, sc = people.hasScore(n);
  if ((mine || sc) && !(await ask('Διαγραφή', mine ? `«${n}» είναι το δικό σου όνομα. Να σβηστεί;` : `Να σβηστεί: ${n};\nΣβήνεται και το σκορ σας.`, 'Διαγραφή', 'Άκυρο'))) return false;
  people.removeAny(n); return true;
}
// Παράθυρο «Ποιος παίζει;» για τα παιχνίδια των δύο
let pickOv = null;
function pickPair(onDone) {
  if (pickOv) pickOv.remove();
  const ov = pickOv = el('div', 'ov form'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  const card = el('div', 'card');
  card.appendChild(el('h2', 'gold', 'Ποιος παίζει;'));
  const l1 = el('label', 'fld'); l1.appendChild(el('span', '', 'Το όνομά σου'));
  const me = nameInput('Παίκτης 1'); me.value = people.get().me; me.id = 'ppMe'; l1.appendChild(me); card.appendChild(l1);
  const f2 = el('div', 'fld'); f2.appendChild(el('span', '', 'Αντίπαλος')); const list = el('div', 'chips'); list.id = 'ppList'; f2.appendChild(list); card.appendChild(f2);
  const form = el('form', 'addrow'); const nw = nameInput('Νέο όνομα'); nw.id = 'ppNew'; const addB = el('button', 'btn', 'Πρόσθεσε'); addB.type = 'submit';
  form.appendChild(nw); form.appendChild(addB); card.appendChild(form);
  const delB = el('button', 'lnk', 'Διαγραφή ονόματος'); delB.type = 'button'; delB.id = 'ppDel'; card.appendChild(delB);
  card.appendChild(el('p', 'hint', 'Με όνομα, το σκορ κρατιέται ξεχωριστά για κάθε φίλο.'));
  let del = false;
  const row = el('div', 'row'); const ok = el('button', 'btn', 'Έτοιμο'); ok.id = 'ppOk'; ok.type = 'button'; row.appendChild(ok); card.appendChild(row);
  ov.appendChild(card); document.body.appendChild(ov);
  const saveMe = () => { const err = people.setMe(me.value); if (err) { toast(err); me.value = people.get().me; } return !err; };
  function paint() {
    const p = people.get(); list.textContent = '';
    if (!p.friends.length) del = false;
    const mk = (label, val) => {
      const rm = del && val, b = el('button', 'chipb' + (rm ? ' del' : p.opp === val ? ' on' : ''), label); b.type = 'button';
      if (rm) b.setAttribute('aria-label', 'Διαγραφή: ' + label);
      b.addEventListener('click', async () => { sfx.tap(); if (rm) { if (await dropName(val)) paint(); } else if (!del) { people.choose(val); paint(); } });
      list.appendChild(b);
    };
    mk('Χωρίς όνομα', ''); p.friends.forEach(f => mk(f, f));
    delB.hidden = !p.friends.length; delB.textContent = del ? 'Τέλος διαγραφής' : 'Διαγραφή ονόματος';
  }
  delB.addEventListener('click', () => { del = !del; sfx.tap(); paint(); });
  me.addEventListener('change', saveMe);
  form.addEventListener('submit', e => {
    e.preventDefault(); saveMe();
    const err = people.add(nw.value); if (err) { toast(err); return; }
    people.choose(cleanName(nw.value)); nw.value = ''; sfx.tap(); paint();
  });
  const close = () => { saveMe(); ov.classList.remove('show'); setTimeout(() => { if (pickOv === ov) { ov.remove(); pickOv = null; } }, 320); if (onDone) onDone(); };
  ok.addEventListener('click', () => { sfx.tap(); if (cleanName(nw.value)) { const err = people.add(nw.value); if (!err) people.choose(cleanName(nw.value)); } close(); });
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  paint(); requestAnimationFrame(() => ov.classList.add('show'));
}

// Επιλογή παικτών για τα παιχνίδια της παρέας. Επιστρέφει { names(), valid() }.
/* ---------- Πρόσωπα: μικρές φωτογραφίες με όνομα, αποθηκευμένες μόνο σε αυτό το κινητό ----------
   Ένα πρόσωπο με το ίδιο όνομα με έναν παίκτη εμφανίζεται δίπλα του σε όλα τα παιχνίδια. */
const faces = (() => {
  const FKEY = 'hub.faces', MAXF = 12, FPX = 192, CB = 600, CR = 250, ZMAX = 5;
  const okImg = v => typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') && v.length < 90000;
  const norm = v => String(v || '').trim().toLocaleLowerCase('el');
  const data = { list: [], pick: '' };
  { const f = store.get(FKEY, null) || {};
    (Array.isArray(f.list) ? f.list : []).forEach(x => { if (x && typeof x.id === 'string' && /^[a-z0-9]{1,12}$/.test(x.id) && okImg(x.img) && data.list.length < MAXF && !data.list.some(y => y.id === x.id)) data.list.push({ id: x.id, name: cleanName(String(x.name || ''), 12) || 'Φίλος', img: x.img }); });
    if (data.list.some(x => x.id === f.pick)) data.pick = f.pick; }
  const save = () => { try { localStorage.setItem(FKEY, JSON.stringify(data)); return true; } catch (e) { return false; } };
  const of = name => { const n = norm(name); const f = n && data.list.find(x => norm(x.name) === n); return f ? f.img : ''; };
  const av = (name, cls) => { const img = of(name); if (!img) return null; const i = el('i', 'av' + (cls ? ' ' + cls : '')); i.style.backgroundImage = `url(${img})`; return i; };
  const dot = (e, name) => { if (!e) return; const img = of(name); e.classList.toggle('face', !!img); e.style.backgroundImage = img ? `url(${img})` : ''; };
  // Κόψιμο της φωτογραφίας: σύρσιμο για μετακίνηση, τσίμπημα ή μπάρα για μεγέθυνση
  const crop = { src: null, w: 0, h: 0, z: 1, zmin: 1, cx: 0, cy: 0 };
  let ui = null, job = null;
  const q = sel => document.querySelector(sel);
  function clamp() { crop.z = Math.max(crop.zmin, Math.min(crop.zmin * ZMAX, crop.z)); const r = CR / crop.z; crop.cx = Math.max(r, Math.min(crop.w - r, crop.cx)); crop.cy = Math.max(r, Math.min(crop.h - r, crop.cy)); }
  function drawCrop() {
    const x = q('#cropCv').getContext('2d'); x.fillStyle = '#2f170a'; x.fillRect(0, 0, CB, CB);
    if (!crop.src) return;
    x.drawImage(crop.src, CB / 2 - crop.cx * crop.z, CB / 2 - crop.cy * crop.z, crop.w * crop.z, crop.h * crop.z);
    x.fillStyle = 'rgba(30,12,2,.62)'; x.beginPath(); x.rect(0, 0, CB, CB); x.moveTo(CB / 2 + CR, CB / 2); x.arc(CB / 2, CB / 2, CR, 0, 6.2832, true); x.fill('evenodd');
    x.strokeStyle = '#ffd256'; x.lineWidth = 5; x.beginPath(); x.arc(CB / 2, CB / 2, CR, 0, 6.2832); x.stroke();
    q('#cropZ').value = String(Math.round(100 * Math.log(crop.z / crop.zmin) / Math.log(ZMAX)));
  }
  function out() { const o = document.createElement('canvas'); o.width = o.height = FPX; const x = o.getContext('2d'), r = CR / crop.z; x.fillStyle = '#fff'; x.fillRect(0, 0, FPX, FPX); x.drawImage(crop.src, crop.cx - r, crop.cy - r, 2 * r, 2 * r, 0, 0, FPX, FPX); return o.toDataURL('image/jpeg', .85); }
  function close(result) { q('#cropOv').classList.remove('show'); crop.src = null; q('#cropName').blur(); const j = job; job = null; if (j) j.res(result); }
  function open(img) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; if (!(iw >= 16 && ih >= 16)) throw new Error('small');
    const k = Math.min(1, 1200 / Math.max(iw, ih)), c = document.createElement('canvas');     // δουλεύουμε σε μικρότερο αντίγραφο: οι φωτογραφίες του κινητού είναι τεράστιες
    c.width = Math.max(16, Math.round(iw * k)); c.height = Math.max(16, Math.round(ih * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    crop.src = c; crop.w = c.width; crop.h = c.height; crop.zmin = 2 * CR / Math.min(c.width, c.height); crop.z = crop.zmin; crop.cx = c.width / 2; crop.cy = c.height / 2; clamp(); drawCrop();
    const fixed = job && job.o.name, nm = q('#cropName'), fr = q('#cropFriends'); nm.value = ''; nm.hidden = !!fixed; fr.textContent = ''; fr.hidden = !!fixed;
    q('#cropT').textContent = fixed ? `${job.o.name}: φέρε το πρόσωπο στον κύκλο` : 'Φέρε το πρόσωπο στον κύκλο';
    if (!fixed) people.everyone().filter(n => !of(n)).slice(0, 6).forEach(n => { const b = el('button', 'chipb', n); b.type = 'button'; b.addEventListener('click', () => { nm.value = n; sfx.tap(); }); fr.appendChild(b); });
    if (job && job.o.onOpen) job.o.onOpen();
    q('#cropOv').classList.add('show');
  }
  function build() {
    if (ui) return; ui = el('div');
    ui.innerHTML = `<div class="ov" id="cropOv" role="dialog" aria-modal="true" aria-labelledby="cropT" style="z-index:85"><div class="card facec">
  <h2 class="gold" id="cropT" style="font-size:22px"></h2>
  <canvas id="cropCv" width="${CB}" height="${CB}" role="img" aria-label="Η φωτογραφία. Σύρε για να τη μετακινήσεις, τσίμπησε ή χρησιμοποίησε τη μπάρα για μεγέθυνση."></canvas>
  <input type="range" id="cropZ" min="0" max="100" value="0" aria-label="Μεγέθυνση">
  <input class="inp" id="cropName" type="text" maxlength="12" placeholder="Όνομα" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Όνομα">
  <div class="chips" id="cropFriends"></div>
  <div class="row"><button class="btn sec" id="cropNo" type="button">Άκυρο</button><button class="btn" id="cropOk" type="button">Αποθήκευση</button></div>
</div></div><input type="file" id="faceFile" accept="image/*" hidden>`;
    document.body.appendChild(ui);
    q('#faceFile').addEventListener('change', e => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      const url = URL.createObjectURL(file), img = new Image();
      const fail = () => { URL.revokeObjectURL(url); toast('Δεν μπόρεσα να ανοίξω αυτή τη φωτογραφία', 2600); };
      img.onload = () => { try { open(img); URL.revokeObjectURL(url); } catch (err) { fail(); } };
      img.onerror = fail; img.src = url;
    });
    const cv = q('#cropCv'), pts = new Map(); let dist = 0;
    const k = () => CB / (cv.getBoundingClientRect().width || CB), span = () => { const a = [...pts.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (err) {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) dist = span(); });
    cv.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p || !crop.src) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, n = pts.size; p.x = e.clientX; p.y = e.clientY;
      crop.cx -= dx * k() / crop.z / n; crop.cy -= dy * k() / crop.z / n;
      if (n === 2) { const d = span(); if (dist > 0 && d > 0) crop.z *= d / dist; dist = d; }
      clamp(); drawCrop();
    });
    const up = e => { pts.delete(e.pointerId); dist = 0; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    q('#cropZ').addEventListener('input', e => { if (!crop.src) return; crop.z = crop.zmin * Math.pow(ZMAX, (+e.target.value || 0) / 100); clamp(); drawCrop(); });
    q('#cropNo').addEventListener('click', () => { sfx.tap(); close(null); });
    q('#cropOk').addEventListener('click', () => {
      if (!crop.src) return;
      const o = job ? job.o : {}, name = o.name || cleanName(q('#cropName').value, 12) || 'Φίλος', old = o.name ? data.list.findIndex(x => norm(x.name) === norm(o.name)) : -1;
      if (old < 0 && data.list.length >= MAXF) { toast(`Μέχρι ${MAXF} πρόσωπα. Σβήσε ένα πρώτα.`, 2400); return; }
      let img = ''; try { img = out(); } catch (err) {}
      if (!okImg(img)) { toast('Δεν μπόρεσα να φτιάξω το πρόσωπο', 2400); return; }
      let id; do { id = Math.random().toString(36).slice(2, 10); } while (!id || data.list.some(x => x.id === id));
      const was = JSON.stringify(data), f = old >= 0 ? Object.assign(data.list[old], { img }) : { id, name, img };
      if (old < 0) data.list.push(f); if (o.pick) data.pick = f.id;
      if (!save()) { const b = JSON.parse(was); data.list = b.list; data.pick = b.pick; toast('Δεν χωράει άλλο πρόσωπο στο κινητό. Σβήσε ένα πρώτα.', 2800); return; }
      sfx.good(); close(f);
    });
  }
  // Ανοίγει τη συλλογή φωτογραφιών και μετά το κόψιμο. o: { name (σταθερό όνομα), pick (να γίνει το επιλεγμένο), onOpen }. Δίνει το πρόσωπο ή null.
  function add(o) { build(); if (job) job.res(null); return new Promise(res => { job = { o: o || {}, res }; const f = q('#faceFile'); f.value = ''; f.click(); }); }
  const rename = (a, b) => { const f = data.list.find(x => norm(x.name) === norm(a)); if (!f || !b || of(b)) return false; f.name = b; return save(); };
  const remove = id => { data.list = data.list.filter(x => x.id !== id); if (data.pick === id) data.pick = ''; return save(); };
  return { MAX: MAXF, get: () => data, save, of, av, dot, add, remove, rename, build, idOf: name => { const n = norm(name), f = data.list.find(x => norm(x.name) === n); return f ? f.id : ''; },
    cropState: () => ({ w: crop.w, h: crop.h, z: crop.z, zmin: crop.zmin, cx: crop.cx, cy: crop.cy, open: !!crop.src }) };
})();

function roster(box, o) {
  const KEY = 'hub.roster.' + o.id;
  let sel = store.get(KEY, null);
  if (!Array.isArray(sel)) sel = null;
  box.classList.add('roster'); box.textContent = '';
  const list = el('div', 'chips'), info = el('small', 'rinfo');
  const form = el('form', 'addrow'), nw = nameInput('Όνομα παίκτη'), addB = el('button', 'btn', 'Πρόσθεσε'); addB.type = 'submit';
  form.appendChild(nw); form.appendChild(addB);
  const delB = el('button', 'lnk rdel', 'Διαγραφή ονόματος'); delB.type = 'button'; let del = false;
  box.appendChild(list); box.appendChild(form); box.appendChild(info); box.appendChild(delB);
  delB.addEventListener('click', () => { del = !del; sfx.tap(); paint(); });
  const names = () => { const all = people.everyone(); return (sel || all).filter(n => all.includes(n)).slice(0, o.max); };
  function paint() {
    const all = people.everyone(), cur = names(); list.textContent = '';
    if (!all.length) del = false;
    delB.hidden = !all.length; delB.textContent = del ? 'Τέλος διαγραφής' : 'Διαγραφή ονόματος';
    all.forEach(n => {
      const i = cur.indexOf(n), b = el('button', 'chipb' + (del ? ' del' : i >= 0 ? ' on' : ''), n); b.type = 'button';
      if (del) b.setAttribute('aria-label', 'Διαγραφή: ' + n); else { const a = faces.av(n); if (a) b.prepend(a); }
      b.addEventListener('click', async () => {
        if (del) { sfx.tap(); if (await dropName(n)) { if (sel) { sel = sel.filter(x => x !== n); store.set(KEY, sel); } paint(); } return; }
        let c = names();
        if (c.includes(n)) c = c.filter(x => x !== n); else if (c.length >= o.max) { toast(`Μέχρι ${o.max} παίκτες`); return; } else c.push(n);
        sel = people.everyone().filter(x => c.includes(x)); store.set(KEY, sel); sfx.tap(); paint();
      });
      list.appendChild(b);
    });
    nw.placeholder = people.get().me ? 'Όνομα παίκτη' : 'Το όνομά σου';
    const k = cur.length;
    info.textContent = !all.length ? 'Γράψε τα ονόματα όσων παίζουν.' : del ? 'Πάτα το όνομα που θέλεις να σβήσεις από τη λίστα.' : k < o.min ? `Παίζουν ${k}. Θέλει τουλάχιστον ${o.min}.` : `Παίζουν ${k}. Πάτα ένα όνομα για να μπει ή να βγει.`;
    if (o.onChange) o.onChange(cur);
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const n = cleanName(nw.value), known = !!n && people.everyone().includes(n);      // όνομα που υπάρχει ήδη: απλώς μπαίνει στην παρτίδα
    if (!known) { const err = people.addAny(nw.value); if (err) { toast(err); return; } }
    const c = names();
    if (known && c.includes(n)) { toast('Παίζει ήδη: ' + n); nw.value = ''; return; }
    if (c.length >= o.max) { toast(`Μέχρι ${o.max} παίκτες`); if (known) return; } else c.push(n);
    sel = people.everyone().filter(x => c.includes(x)); store.set(KEY, sel); nw.value = ''; sfx.tap(); paint();
  });
  paint();
  return { names, valid: () => { const k = names().length; return k >= o.min && k <= o.max; }, repaint: paint };
}

// «Δώσε το κινητό»: αδιαφανής οθόνη ανάμεσα σε δύο παίκτες, για να μη φαίνεται τίποτα
let passEl = null;
function handoff(o) {
  return new Promise(res => {
    if (passEl) passEl.remove();
    const p = passEl = el('div', 'pass'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true');
    const box = el('div', 'passbox');
    box.appendChild(el('small', '', o.over || 'Δώσε το κινητό'));
    { const a = faces.av(o.to, 'big'); if (a) box.appendChild(a); else box.insertAdjacentHTML('beforeend', '<svg class="hand" viewBox="0 0 64 64" aria-hidden="true"><rect x="21" y="4" width="22" height="38" rx="5" fill="#fbf3df" stroke="#4a230b" stroke-width="2.5"/><rect x="25" y="9" width="14" height="24" rx="2" fill="#e3a96c"/><circle cx="32" cy="37.5" r="1.8" fill="#4a230b"/><path d="M9 49c9 11 35 11 45 1" fill="none" stroke="#ffd256" stroke-width="4" stroke-linecap="round"/><path d="M46 47l9 2-2 9" fill="none" stroke="#ffd256" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'); }
    box.appendChild(el('h2', 'gold', o.to));
    if (o.text) box.appendChild(el('p', '', o.text));
    const b = el('button', 'btn', o.button || 'Το πήρα'); b.type = 'button'; b.id = 'passGo';
    b.addEventListener('click', () => { sfx.tap(); p.remove(); if (passEl === p) passEl = null; res(); });
    box.appendChild(b); p.appendChild(box); document.body.appendChild(p);
  });
}
// «Κράτα πατημένο για να δεις»: δείχνει κάτι κρυφό μόνο όσο το δάχτυλο είναι κάτω (ακόμα κι αν το κουμπί μετακινηθεί)
function hold(btn, show, hide) {
  let id = null, on = false;
  const off = () => { if (on) { on = false; id = null; hide(); } };
  btn.style.touchAction = 'none';
  btn.addEventListener('pointerdown', e => { if (on || (e.pointerType === 'mouse' && e.button !== 0)) return; e.preventDefault(); id = e.pointerId; try { btn.setPointerCapture(id); } catch (err) {} on = true; show(); });
  btn.addEventListener('pointerup', e => { if (e.pointerId === id) off(); });
  btn.addEventListener('pointercancel', e => { if (e.pointerId === id) off(); });
  btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !on) { e.preventDefault(); on = true; show(); } });
  btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') off(); });
  btn.addEventListener('blur', off);
  document.addEventListener('visibilitychange', () => { if (document.hidden) off(); });
}
/* ---------- Οδηγίες («i») ----------
   sections: [{ h: 'Τίτλος', p: ['παράγραφος', ...], l: ['κουκκίδα', ...], d: [['όρος', 'τι κάνει'], ...] }, ...] ή συνάρτηση που τα επιστρέφει */
let infoEl = null;
function infoShow(sections, title) {
  if (infoEl) infoEl.remove();
  const ov = infoEl = el('div', 'ov infoov'), card = el('div', 'card infoc'), list = el('div', 'infol'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.style.zIndex = 85;
  card.appendChild(el('h2', 'gold', title || 'Πώς παίζεται')); list.tabIndex = 0;
  (typeof sections === 'function' ? sections() : sections).forEach(s => {
    if (s.h) list.appendChild(el('h3', '', s.h));
    (s.p || []).forEach(t => list.appendChild(el('p', '', t)));
    if (s.l) { const ul = el('ul'); s.l.forEach(t => ul.appendChild(el('li', '', t))); list.appendChild(ul); }
    if (s.d) { const dl = el('dl'); s.d.forEach(([a, b]) => { dl.appendChild(el('dt', '', a)); dl.appendChild(el('dd', '', b)); }); list.appendChild(dl); }
  });
  const row = el('div', 'row'), ok = el('button', 'btn', 'Κατάλαβα'); ok.type = 'button'; ok.id = 'infoOk'; row.appendChild(ok);
  card.appendChild(list); card.appendChild(row); ov.appendChild(card); document.body.appendChild(ov);
  const close = () => { ov.classList.remove('show'); setTimeout(() => { ov.remove(); if (infoEl === ov) infoEl = null; }, 320); };
  ok.addEventListener('click', () => { sfx.tap(); close(); });
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  requestAnimationFrame(() => ov.classList.add('show'));
}
function info(sections, title) {                      // βάζει το «i» δίπλα στον τίτλο της σελίδας
  const h1 = document.querySelector('.top h1'); if (!h1 || document.querySelector('#infoBtn')) return;
  const wrap = el('div', 'ttl'); h1.parentNode.insertBefore(wrap, h1); wrap.appendChild(h1);
  const b = el('button', 'ib', 'i'); b.type = 'button'; b.id = 'infoBtn'; b.setAttribute('aria-label', 'Πώς παίζεται'); wrap.appendChild(b);
  b.addEventListener('click', () => { sfx.tap(); infoShow(sections, title); });
}
const DOC2P = [{ h: 'Παίκτες και σκορ', l: [
  '«2 παίκτες»: παίζετε στο ίδιο κινητό, ο ένας μετά τον άλλον. «Με το κινητό»: παίζεις εσύ εναντίον του κινητού.',
  'Πάτα πάνω στα ονόματα για να γράψεις το δικό σου και να διαλέξεις ή να προσθέσεις αντίπαλο.',
  'Με όνομα, οι νίκες μετράνε ξεχωριστά για κάθε φίλο και φαίνονται στη σελίδα «Παίκτες». Οι παρτίδες με το κινητό μετράνε χωριστά.',
  'Ξεκινάτε εναλλάξ: όποιος δεν ξεκίνησε στην προηγούμενη παρτίδα ξεκινάει τώρα.',
  'Το κουμπί πάνω δεξιά αρχίζει νέα παρτίδα. Αν κλείσεις την εφαρμογή, η παρτίδα σε περιμένει.' ] }];
// Ερώτηση ναι/όχι με δικό μας παράθυρο
function ask(title, text, yes, no) {
  return new Promise(res => {
    const ov = el('div', 'ov'), card = el('div', 'card'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.style.zIndex = 90;
    card.appendChild(el('h2', 'gold', title)); if (text) card.appendChild(el('p', '', text));
    const row = el('div', 'row'), n = el('button', 'btn sec', no || 'Όχι'), y = el('button', 'btn', yes || 'Ναι'); n.type = y.type = 'button'; n.dataset.a = 'no'; y.dataset.a = 'yes';
    row.appendChild(n); row.appendChild(y); card.appendChild(row); ov.appendChild(card); document.body.appendChild(ov);
    const done = v => { ov.classList.remove('show'); setTimeout(() => ov.remove(), 320); res(v); };
    n.addEventListener('click', () => done(false)); y.addEventListener('click', () => { sfx.tap(); done(true); });
    requestAnimationFrame(() => ov.classList.add('show'));
  });
}
// Αντίστροφη μέτρηση με μπάρα. Επιστρέφει { stop(), left() }.
// Κρατάει την οθόνη ανοιχτή όσο κάποιος το έχει ζητήσει (χρόνος που τρέχει, κινητό στο μέτωπο). Όπου δεν υποστηρίζεται, απλώς δεν κάνει τίποτα.
const awake = (() => {
  let want = 0, lock = null;
  const get = () => { if (!want || lock || document.hidden || !navigator.wakeLock) return; try { navigator.wakeLock.request('screen').then(l => { if (!want) { l.release().catch(() => {}); return; } lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }).catch(() => {}); } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) get(); });
  return { on() { want++; get(); }, off() { want = Math.max(0, want - 1); if (!want && lock) { const l = lock; lock = null; try { l.release().catch(() => {}); } catch (e) {} } }, state: () => ({ want, held: !!lock }) };
})();
function countdown(box, secs, o = {}) {
  box.classList.add('cd'); box.textContent = '';
  const bar = el('i'), num = el('b'); box.appendChild(bar); box.appendChild(num);
  if (box.__cd) box.__cd.stop();                     // ένα ρολόι τη φορά σε κάθε θέση
  const end = Date.now() + secs * 1000; let t = 0, dead = false, last = -1; awake.on();
  const left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000));
  const fmt = s => s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : String(s);
  function tick() {
    if (dead) return;
    const l = left(), frac = Math.max(0, (end - Date.now()) / (secs * 1000));
    bar.style.transform = `scaleX(${frac})`; num.textContent = fmt(l);
    box.classList.toggle('low', l <= 10);
    if (l !== last) { last = l; if (l <= 5 && l > 0) tone(880, .08, { type: 'triangle', vol: .06 }); if (o.onTick) o.onTick(l); }
    if (l <= 0) { dead = true; awake.off(); if (o.onEnd) o.onEnd(); return; }
    t = setTimeout(tick, 200);
  }
  tick();
  return (box.__cd = { stop() { if (!dead) awake.off(); dead = true; clearTimeout(t); }, left });
}

/* ---------- Πλαίσιο παιχνιδιού για δύο ----------
   G = { id, title, ratio, icons?, newState(first), play(s, move), result(s) -> null | {winner: 0|1|-1, ...},
         scores?(s) -> [a, b], note?(s, names) -> string, ai(s) -> move, draw(el, s, api) }
   Η κατάσταση s πρέπει να είναι απλό JSON και να έχει s.turn (0 ή 1). */
function duel(G) {
  const KEY = 'hub.' + G.id;
  document.body.classList.add('game', 'noland');
  document.body.insertAdjacentHTML('afterbegin', `
<div class="duel">
  <div class="side">
    <header class="top">
      <a class="rb" id="back" href="./" aria-label="Μενού παιχνιδιών">${ICON.back}</a>
      <h1 class="gold">${G.title}</h1>
      <button class="rb" id="new" aria-label="Νέα παρτίδα">${ICON.again}</button>
    </header>
    <div class="seg" role="group" aria-label="Αντίπαλος"><button data-m="2p">2 παίκτες</button><button data-m="ai">Με το κινητό</button></div>
    <div class="players">
      ${[0, 1].map(k => `<div class="chip" id="chip${k}"><i class="pd d${k}"></i><div class="who"><span class="nm"></span><small class="wn"></small></div><b class="gold pts"></b></div>`).join('')}
    </div>
    <div class="status" id="status" aria-live="polite"></div>
  </div>
  <div class="gboard" id="board" style="--ratio:${G.ratio || 1}"></div>
</div>
<div class="ov" id="endOv" role="dialog" aria-modal="true"><div class="card">
  <h2 class="gold" id="endT"></h2><p id="endP"></p>
  <div class="row"><button class="btn" id="endAgain">Ξανά</button></div>
  <div class="row"><a class="btn sec" href="./">Μενού παιχνιδιών</a></div>
</div></div>`);
  const $ = s => document.querySelector(s);
  const boardEl = $('#board'), endOv = $('#endOv');
  if (G.info) info(G.info.concat(DOC2P));
  if (G.icons) [0, 1].forEach(k => { const d = $(`#chip${k} .pd`); d.className = 'pd'; d.innerHTML = G.icons[k]; });

  const sv = store.get(KEY, {}) || {};
  let mode = sv.mode === 'ai' ? 'ai' : '2p';
  const okW = w => Array.isArray(w) && w.length === 2 && w.every(Number.isInteger);
  const wins = { '2p': okW(sv.wins && sv.wins['2p']) ? sv.wins['2p'] : [0, 0], ai: okW(sv.wins && sv.wins.ai) ? sv.wins.ai : [0, 0] };
  let first = sv.first === 1 ? 1 : 0;
  let s = null, done = null, busy = false, timer = 0;
  try { if (sv.s && (sv.s.turn === 0 || sv.s.turn === 1) && !G.result(sv.s)) s = sv.s; } catch (e) { s = null; }
  if (!s) s = G.newState(first);

  const names = () => mode === 'ai' ? ['Εσύ', 'Κινητό'] : people.pair().names;
  // Νίκες που φαίνονται: με το κινητό, ή με τον φίλο που έχεις διαλέξει, ή (χωρίς όνομα) οι γενικές των δύο παικτών
  const tally = () => mode === 'ai' ? wins.ai : (people.tally(G.id) || wins['2p']);
  const persist = () => store.set(KEY, { mode, wins, first, s: done ? null : s });
  const aiTurn = () => mode === 'ai' && s.turn === 1 && !done;

  function render() {
    const nm = names(), sc = G.scores ? G.scores(s) : null, tl = tally();
    [0, 1].forEach(k => {
      const c = $('#chip' + k);
      c.classList.toggle('on', !done && s.turn === k);
      c.querySelector('.nm').textContent = nm[k]; if (!G.icons) faces.dot(c.querySelector('.pd'), mode === '2p' ? nm[k] : '');
      c.querySelector('.wn').textContent = sc ? 'Νίκες: ' + tl[k] : 'Νίκες';
      c.querySelector('.pts').textContent = sc ? sc[k] : tl[k];
      c.classList.toggle('tap', mode === '2p');
    });
    document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    let st = '';
    if (!done) {
      const note = G.note ? G.note(s, nm) : '';
      st = note || (mode === 'ai' ? (s.turn === 0 ? 'Η σειρά σου' : 'Παίζει το κινητό...') : say.turn(nm[s.turn]));
    }
    $('#status').textContent = st;
    G.draw(boardEl, s, { move, can: !done && !busy && !aiTurn(), done, mode });
  }
  function move(m) {
    if (done || busy || aiTurn()) return;
    apply(m);
  }
  function apply(m) {
    G.play(s, m);
    sfx.place(); haptic();
    after();
  }
  function after() {
    done = G.result(s);
    if (done) { finish(); return; }
    persist();
    if (aiTurn()) {
      busy = true; render();
      clearTimeout(timer);
      timer = setTimeout(() => { busy = false; if (!aiTurn()) { render(); return; } apply(G.ai(s)); }, G.aiDelay || 600);
    } else render();
  }
  function finish() {
    const nm = names(), w = done.winner;
    if (mode === 'ai' || !people.record(G.id, w)) { if (w >= 0) wins[mode][w]++; }
    first = 1 - first;
    persist(); render();
    const sc = G.scores ? G.scores(s) : null, tl = tally();
    $('#endT').textContent = w < 0 ? 'Ισοπαλία' : mode === 'ai' ? (w === 0 ? 'Κέρδισες!' : 'Κέρδισε το κινητό') : say.win(nm[w]);
    $('#endP').textContent = sc ? `${nm[0]}: ${sc[0]}\n${nm[1]}: ${sc[1]}` : `Νίκες\n${nm[0]}: ${tl[0]}\n${nm[1]}: ${tl[1]}`;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (w < 0) sfx.draw(); else if (mode === 'ai' && w === 1) sfx.lose(); else sfx.win();
      endOv.classList.add('show');
    }, G.endDelay || 900);
  }
  function fresh() {
    clearTimeout(timer); busy = false; done = null;
    endOv.classList.remove('show');
    s = G.newState(first);
    after();
  }
  $('#new').addEventListener('click', () => { sfx.tap(); fresh(); });
  $('#endAgain').addEventListener('click', fresh);
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.m === mode) return;
    mode = b.dataset.m; sfx.tap(); fresh();
  }));
  [0, 1].forEach(k => $('#chip' + k).addEventListener('click', () => { if (mode === '2p') { sfx.tap(); pickPair(render); } }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  window.addEventListener('pagehide', persist);
  if (location.hash === '#test') window.__h = {
    get: () => ({ s: JSON.parse(JSON.stringify(s)), mode, wins: JSON.parse(JSON.stringify(wins)), done, busy, first }),
    set: (ns, m) => { clearTimeout(timer); busy = false; done = null; endOv.classList.remove('show'); if (m) mode = m; s = ns; after(); },
    move: m => move(m), G,
  };
  after();
  registerSW();
}

/* ---------- Ελληνικό πληκτρολόγιο οθόνης (χωρίς τόνους, 24 γράμματα) ---------- */
const AL = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';
function greekKey(e) {                              // γράμμα από κανονικό πληκτρολόγιο (για υπολογιστή)
  if (!e.key || e.key.length !== 1) return null;
  const k = e.key.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace('ς', 'Σ');
  return AL.includes(k) ? k : null;
}
function keyboard(el, o) {
  const ROWS = ['ΕΡΤΥΘΙΟΠ', 'ΑΣΔΦΓΗΞΚΛ', 'ΖΧΨΩΒΝΜ'];
  el.classList.add('kb'); el.textContent = '';
  const keys = {};
  ROWS.forEach((row, ri) => {
    const r = document.createElement('div'); r.className = 'kr';
    const add = (label, cls, fn, aria) => {
      const b = document.createElement('button');
      if (cls) b.className = cls;
      b.innerHTML = label; if (aria) b.setAttribute('aria-label', aria);
      b.addEventListener('click', () => { if (!el.classList.contains('off')) fn(); });
      r.appendChild(b); return b;
    };
    if (ri === 2 && o.onEnter) add(o.enterLabel || 'ΟΚ', 'wide', () => o.onEnter(), 'Υποβολή');
    for (const ch of row) keys[ch] = add(ch, '', () => { sfx.tap(); o.onKey(ch); });
    if (ri === 2 && o.onBack) add('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>', 'wide', () => o.onBack(), 'Σβήσιμο');
    el.appendChild(r);
  });
  document.addEventListener('keydown', e => {
    if (el.classList.contains('off') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Enter' && o.onEnter) { e.preventDefault(); o.onEnter(); }
    else if (e.key === 'Backspace' && o.onBack) { e.preventDefault(); o.onBack(); }
    else { const k = greekKey(e); if (k && !keys[k].disabled) o.onKey(k); }
  });
  return {
    keys,
    mark(map) { for (const ch of AL) { keys[ch].className = map[ch] || ''; } },      // map: γράμμα -> 'ok' | 'mid' | 'no'
    disable(set) { for (const ch of AL) keys[ch].disabled = !!set && set.has(ch); },
    enable(on) { el.classList.toggle('off', !on); },
  };
}
let toastEl = null, toastT = 0;
function toast(msg, ms = 1500) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms);
}
// Λέξεις από το words-el.js (γράμματα a..x = Α..Ω)
const decodeWords = (s, L) => { const out = []; for (let i = 0; i + L <= s.length; i += L) { let w = ''; for (let k = 0; k < L; k++) w += AL[s.charCodeAt(i + k) - 97]; out.push(w); } return out; };
const decodeWord = t => { let w = ''; for (let k = 0; k < t.length; k++) w += AL[t.charCodeAt(k) - 97]; return w; };
function registerSW() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    // Αυτόματη ενημέρωση: έλεγχος για νέα έκδοση σε κάθε άνοιγμα/επιστροφή στην εφαρμογή και, μόλις κατέβει, επαναφόρτωση.
    window.addEventListener('load', () => {
      const sw = navigator.serviceWorker, had = !!sw.controller; let done = false;
      // Νέα έκδοση: στο μενού ή πριν αγγίξεις κάτι φορτώνει αμέσως. Μέσα σε παιχνίδι που ήδη παίζεις δεν σε κόβει: τη βλέπεις στην επόμενη σελίδα που θα ανοίξεις
      sw.addEventListener('controllerchange', () => {
        if (!had || done) return; done = true;
        if (!touched || !document.body.classList.contains('game')) location.reload();
      });
      sw.register('sw.js').then(reg => {
        if (!reg || !reg.update) return;
            const check = () => { if (navigator.onLine !== false) reg.update().catch(() => {}); };
        document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });

      }).catch(() => {});
    });
  }
}

window.Hub = { store, sound, sfx, tone, haptic, duel, ICON, AL, keyboard, toast, decodeWords, decodeWord, registerSW,
  people, faces, awake, party, say, pickPair, roster, handoff, hold, ask, countdown, el, cleanName, GAMES2, info, infoShow, DOC2P };
})();
