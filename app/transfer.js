/* Mallou · μεταφορά δεδομένων ανάμεσα σε εφαρμογές του giormall.github.io.
   Στο iPhone κάθε εικονίδιο της οθόνης Αφετηρίας έχει τη δική του αποθήκη, οπότε τα δεδομένα του παλιού
   MallouGames ή του Σήματα Β δεν φαίνονται μόνα τους στο Mallou. Από εδώ βγαίνει ένα αρχείο με όλα,
   και το ίδιο αρχείο περνάει στην άλλη εφαρμογή. Δέχεται και το αντίγραφο του παλιού Προγράμματος
   (programma-backup.json) και τον κωδικό προόδου του Διαβάσματος. */
(function (root) {
  'use strict';
  const GROUPS = [
    [k => k === 'plan_v1', 'Πρόγραμμα'],
    [k => k === 'diktya-d1-v1', 'Διάβασμα'],
    [k => k.startsWith('simata-'), 'Σήματα Β'],
    [k => k.startsWith('hub.') || k.startsWith('onyx.'), 'MallouGames'],
    [k => k.startsWith('mallou.'), 'Ρυθμίσεις Mallou']
  ];
  const groupOf = k => (GROUPS.find(g => g[0](k)) || [0, null])[1];

  function readAll() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (groupOf(k)) out[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return out;
  }
  function summary(keys) {
    const g = {};
    Object.keys(keys).forEach(k => { const n = groupOf(k); if (n) g[n] = (g[n] || 0) + 1; });
    return Object.keys(g);
  }

  /* Ό,τι κι αν δώσεις (αρχείο Mallou, αντίγραφο Προγράμματος, κωδικός Διαβάσματος) → {keys} ή σφάλμα. */
  function parse(text) {
    text = (text || '').trim();
    if (!text) throw new Error('Κενό.');
    const BAD = 'Δεν το αναγνωρίζω ως δεδομένα του Mallou.';
    let obj = null;
    try {
      if (/^MALLOU1:/.test(text)) obj = JSON.parse(decodeURIComponent(escape(atob(text.slice('MALLOU1:'.length).replace(/\s+/g, '')))));
      else obj = JSON.parse(text);
    } catch (e) { throw new Error(BAD); }
    if (obj && obj.app === 'mallou' && obj.keys && typeof obj.keys === 'object') {
      const keys = {};
      Object.keys(obj.keys).forEach(k => { if (groupOf(k) && typeof obj.keys[k] === 'string') keys[k] = obj.keys[k]; });
      return keys;
    }
    if (obj && Array.isArray(obj.shifts) && Array.isArray(obj.exams)) return { plan_v1: JSON.stringify(obj) };
    if (obj && obj.L && typeof obj.L === 'object' && typeof obj.xp === 'number') return { 'diktya-d1-v1': JSON.stringify(obj) };
    throw new Error(BAD);
  }

  function apply(keys) {
    let n = 0;
    Object.keys(keys).forEach(k => { try { localStorage.setItem(k, keys[k]); n++; } catch (e) { throw new Error('Δεν χωράει στη μνήμη της εφαρμογής.'); } });
    return n;
  }

  function fileName() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `mallou-dedomena-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
  }

  async function exportAll(from) {
    const keys = readAll();
    if (!Object.keys(keys).length) throw new Error('Δεν υπάρχουν δεδομένα σε αυτή την εφαρμογή.');
    const text = JSON.stringify({ app: 'mallou', v: 1, from: from || location.pathname, at: new Date().toISOString(), keys });
    const name = fileName();
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Δεδομένα Mallou' });
        return { how: 'share', groups: summary(keys) };
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return { how: 'cancel', groups: [] };
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return { how: 'download', groups: summary(keys) };
  }

  /* Εισαγωγή με ερώτηση πριν σβηστεί κάτι που ήδη υπάρχει. */
  function importKeys(keys, ask) {
    const now = readAll();
    const clash = summary(Object.fromEntries(Object.keys(keys).filter(k => now[k] != null && now[k] !== keys[k]).map(k => [k, 1])));
    if (clash.length && !(ask || confirm)(`Θα αντικατασταθούν τα δεδομένα που υπάρχουν εδώ για: ${clash.join(', ')}. Συνέχεια;`)) return null;
    apply(keys);
    return summary(keys);
  }

  /* Ένα μικρό πάνελ με εξαγωγή και εισαγωγή, για όποια σελίδα το θέλει. */
  function mount(el, opt) {
    opt = opt || {};
    const here = summary(readAll());
    el.innerHTML = `
      <div class="xf">
        <p class="xf-k">Σε αυτή την εφαρμογή</p>
        <p class="xf-v">${here.length ? here.join(' · ') : 'Δεν υπάρχουν αποθηκευμένα δεδομένα.'}</p>
        <button class="xf-btn" data-x="exp" ${here.length ? '' : 'disabled'}>Βγάλε αρχείο με όλα</button>
        <p class="xf-note">Στο iPhone ανοίγει η Κοινοποίηση: διάλεξε «Αποθήκευση στα Αρχεία».</p>
        <p class="xf-k" style="margin-top:22px">Φέρε δεδομένα εδώ</p>
        <label class="xf-btn ghost">Διάλεξε αρχείο<input type="file" accept=".json,application/json,text/plain" data-x="file" hidden></label>
        <p class="xf-note">Δέχεται το αρχείο του Mallou και το «programma-backup.json» του παλιού Προγράμματος.</p>
        <details class="xf-code"><summary>Έχω κωδικό προόδου</summary>
          <textarea rows="4" placeholder="MALLOU1:..." data-x="code"></textarea>
          <button class="xf-btn ghost" data-x="paste">Εισαγωγή κωδικού</button>
        </details>
        <p class="xf-st" data-x="st" role="status" aria-live="polite"></p>
      </div>`;
    const $ = s => el.querySelector(`[data-x="${s}"]`);
    const say = (m, bad) => { const s = $('st'); s.textContent = m; s.className = 'xf-st' + (bad ? ' bad' : ' ok'); };
    const done = g => { if (!g) return; say(`Πέρασαν: ${g.join(', ')}.`); if (opt.onImport) opt.onImport(g); };
    $('exp').onclick = async () => {
      try {
        const r = await exportAll(opt.from);
        if (r.how === 'download') say(`Κατέβηκε το αρχείο (${r.groups.join(', ')}).`);
        else if (r.how === 'share') say(`Έτοιμο (${r.groups.join(', ')}). Άνοιξε τώρα το Mallou και φέρ' το από εκεί.`);
      } catch (e) { say(e.message, true); }
    };
    $('file').onchange = async e => {
      const f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f) return;
      try { done(importKeys(parse(await f.text()))); } catch (err) { say(err.message || 'Το αρχείο δεν διαβάζεται.', true); }
    };
    $('paste').onclick = () => {
      try { done(importKeys(parse($('code').value))); $('code').value = ''; } catch (err) { say(err.message || 'Ο κωδικός δεν διαβάζεται.', true); }
    };
  }

  root.MallouTransfer = { readAll, parse, apply, importKeys, exportAll, mount, summary };
})(window);
