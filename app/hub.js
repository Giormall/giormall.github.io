/* Mallou · κέλυφος (μπάρα εφαρμογών) και η οθόνη «Σήμερα».
   Το `S` είναι global γιατί το διαβάζει το planner/core.js (eventsFor). */
let S = null;

(function () {
  'use strict';
  /* ---------- ύψος εφαρμογής (iPhone και Android) ----------
     Ως εφαρμογή στην οθόνη Αφετηρίας, το iOS 26 δίνει στη σελίδα μικρότερο ύψος από την οθόνη (κενό κάτω, σαν φάντασμα
     της μπάρας του Safari). Εδώ μετράμε το πραγματικό ύψος και το βάζουμε στο --appH, ώστε η μπάρα εφαρμογών να κάθεται
     πάντα στο κάτω άκρο. Στον browser δεν πειράζουμε τίποτα: εκεί μετράει το ύψος της σελίδας. */
  const isStandalone = () => !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let vhProbe = null;
  function fitHeight() {
    const root = document.documentElement;
    if (!isStandalone()) { root.style.removeProperty('--appH'); return; }
    if (!vhProbe) {
      vhProbe = document.createElement('div');
      vhProbe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:100vh;visibility:hidden;pointer-events:none';
      document.body.appendChild(vhProbe);
    }
    let h = Math.max(window.innerHeight || 0, root.clientHeight || 0, vhProbe.offsetHeight || 0);
    if (isIOS && window.screen) {
      // σε πλήρη οθόνη (όχι split view στο iPad) το σωστό ύψος είναι το ύψος της οθόνης
      const portrait = window.innerHeight >= window.innerWidth;
      const sw = Math.min(screen.width, screen.height), sh = Math.max(screen.width, screen.height);
      const fullW = portrait ? sw : sh, fullH = portrait ? sh : sw;
      if (Math.abs(window.innerWidth - fullW) <= 2) h = Math.max(h, fullH);
    }
    root.style.setProperty('--appH', Math.round(h) + 'px');
  }
  let fitRaf = 0;
  const fitSoon = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitHeight); };
  fitHeight();
  addEventListener('resize', fitSoon);
  addEventListener('orientationchange', () => setTimeout(fitHeight, 300));
  addEventListener('pageshow', fitSoon);
  if (window.visualViewport) visualViewport.addEventListener('resize', fitSoon);
  // αν το iOS μετακινήσει τη σελίδα (π.χ. μετά το πληκτρολόγιο), γύρνα τη στη θέση της
  const typing = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  addEventListener('scroll', () => { if (window.scrollY && !typing()) window.scrollTo(0, 0); }, { passive: true });
  document.addEventListener('focusout', () => setTimeout(() => { if (!typing()) { if (window.scrollY) window.scrollTo(0, 0); fitHeight(); } }, 120));

  const KEY_PLAN = 'plan_v1', KEY_STUDY = 'diktya-d1-v1', KEY_CFG = 'mallou.plan';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const WD3 = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
  const WDL = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
  const WDU = ['ΚΥΡΙΑΚΗ', 'ΔΕΥΤΕΡΑ', 'ΤΡΙΤΗ', 'ΤΕΤΑΡΤΗ', 'ΠΕΜΠΤΗ', 'ΠΑΡΑΣΚΕΥΗ', 'ΣΑΒΒΑΤΟ'];
  const MG = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
  const pad = n => String(n).padStart(2, '0');
  const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dOf = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const plusDays = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return isoOf(d); };
  const dm = s => { const d = dOf(s); return `${d.getDate()}/${d.getMonth() + 1}`; };
  const toM = t => t === '24:00' ? 1440 : (([h, m]) => h * 60 + m)(t.split(':').map(Number));
  const hhmm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const dur = m => {
    m = Math.round(m / 5) * 5;
    const h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? `${h}ω ${r}'` : `${h}ω`) : `${r}'`;
  };
  const hoursWord = h => `${String(h).replace('.', ',')} ${h === 1 ? 'ώρα' : 'ώρες'}`;

  /* ---------- χρώματα ---------- */
  // κάθε μάθημα έχει το δικό του χρώμα· τα γεγονότα του Προγράμματος έχουν χρώμα ανά είδος
  const COURSE = {
    dik: { c: '#4C8DFF', deep: '#2456C9', short: 'Δίκτυα' },
    sim: { c: '#A78BFA', deep: '#6544C4', short: 'Σήματα & Συστήματα' },
    ari: { c: '#22D3EE', deep: '#0E7490', short: 'Αριθμητική Ανάλυση' },
    psi: { c: '#4ADE80', deep: '#15803D', short: 'Ψηφιακά Κυκλώματα' },
    les: { c: '#F472B6', deep: '#B0336C', short: 'Λειτουργικά ΙΙ' },
    alg: { c: '#A3E635', deep: '#4B7A0E', short: 'Αλγόριθμοι' }
  };
  const OWN = { c: '#94A3B8', deep: '#475569' };
  const KIND = { shift: '#F5A524', class: '#8E9AAF', exam: '#FF4D4F', custom: '#A1A1AA', out: '#A1A1AA', study: '#A1A1AA' };
  const col = cid => COURSE[cid] || OWN;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v * (1 - t) + y[i] * t)).join(',')})`; };
  const vars = c => `--c:${c};--cb:${mix('#0B0B0D', c, 0.17)};--ct:${mix(c, '#FFFFFF', 0.72)}`;

  /* ---------- δεδομένα ---------- */
  function loadS() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY_PLAN) || 'null');
      if (!raw || typeof raw !== 'object') return null;
      const s = Object.assign({ me: null, people: [], shifts: [], exams: [], timetable: null, semester: null, myCourses: [],
        labGroups: {}, rooms: {}, terms: {}, custom: [], shiftEdits: {}, extraOff: [], imported: {} }, raw);
      if (s.termStart && s.semester && !s.terms[s.semester]) s.terms[s.semester] = { start: s.termStart, end: s.termEnd || '' };
      return s;
    } catch (e) { return null; }
  }
  function loadProg() {
    let s;
    try { s = JSON.parse(localStorage.getItem(KEY_STUDY) || '{}') || {}; } catch (e) { s = {}; }
    if (typeof s.xp !== 'number') s.xp = 0;
    if (!s.L || typeof s.L !== 'object') s.L = {};
    const old = {};
    Object.keys(s).forEach(k => { if (/^(t\d+|final)$/.test(k)) old[k] = s[k]; });
    if (Object.keys(old).length) s.L['dik-01'] = Object.assign(old, s.L['dik-01'] || {});
    return s;
  }
  function loadCfg() { try { return JSON.parse(localStorage.getItem(KEY_CFG) || '{}') || {}; } catch (e) { return {}; } }
  function saveCfg() { try { localStorage.setItem(KEY_CFG, JSON.stringify(CFG)); } catch (e) {} }
  const hasPlanner = () => !!(S && ((S.shifts && S.shifts.length) || S.timetable || (S.custom && S.custom.length)));
  const evsOn = d => { if (!hasPlanner()) return []; try { return eventsFor(d) || []; } catch (e) { return []; } };

  let IDX = null, CFG = loadCfg(), PROG = loadProg(), R = null, SEL = null;
  let pendingReload = false, lastCheck = 0; // αυτόματη ενημέρωση (δες πιο κάτω)

  function compute() {
    S = loadS(); PROG = loadProg();
    R = MallouPlan.compute({ S, eventsFor: hasPlanner() ? eventsFor : null, idx: IDX || { courses: [] }, prog: PROG, cfg: CFG, now: new Date() });
    if (!SEL || SEL < R.today) SEL = R.today;
    return R;
  }
  const dayOf = d => R.days.find(x => x.date === d) || null;

  /* ---------- κείμενα ---------- */
  function lec(id) {
    if (!IDX || !id) return null;
    for (const c of IDX.courses) { const l = c.lecs.find(x => x.id === id); if (l) return { c, l, unit: c.unit || 'Διάλεξη' }; }
    return null;
  }
  function topicsText(ts) {
    const nums = ts.filter(t => t !== 'final').map(t => +t.slice(1)).sort((a, b) => a - b);
    const boss = ts.includes('final');
    let s = '';
    if (nums.length) {
      const runs = [];
      nums.forEach(n => { const r = runs[runs.length - 1]; if (r && n === r[1] + 1) r[1] = n; else runs.push([n, n]); });
      s = (nums.length === 1 ? 'ενότητα ' : 'ενότητες ') + runs.map(r => r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`).join(', ');
    }
    if (boss) s += (s ? ' και ' : '') + 'Boss';
    return s;
  }
  function lecHead(it) {
    const L = lec(it.lec);
    if (!L) return it.title || '';
    // στα μαθήματα όπου ο τίτλος είναι απλώς «Διάλεξη 3», δεν τον γράφουμε δύο φορές
    return /^(Διάλεξη|Ενότητα|Σειρά)\s*\d+$/i.test(L.l.title.trim()) ? `${L.unit} ${L.l.n}` : `${L.unit} ${L.l.n} · ${L.l.title}`;
  }
  function itemText(it, brief) {
    if (it.kind === 'own') return 'Με το δικό σου υλικό';
    if (it.kind === 'free') return it.title;
    const L = lec(it.lec);
    const head = brief && L ? `${L.unit} ${L.l.n}` : lecHead(it);
    const sc = it.scores && it.scores.length ? ` (${it.scores.map(s => s + '%').join(', ')})` : '';
    if (it.kind === 'review') return `Επανάληψη: ${head}, ${topicsText(it.topics)}${brief ? '' : sc}`;
    if (it.kind === 'weak') return `Ξανά: ${head}, ${topicsText(it.topics)}${brief ? '' : sc}`;
    return `${head}, ${topicsText(it.topics)}`;
  }
  const firstLec = b => (b.items.find(i => i.lec) || {}).lec || null;
  // επανάληψη πριν από εξέταση, σε μία γραμμή: «Boss 2, 3, 4 και αδύναμες ενότητες»
  function reviewLine(b) {
    const ns = b.items.filter(i => i.lec && i.topics.includes('final')).map(i => (lec(i.lec) || { l: {} }).l.n).filter(Boolean);
    const weak = b.items.some(i => i.lec && !i.topics.includes('final'));
    return (ns.length ? `Boss ${ns.join(', ')}` : 'Επανάληψη') + (weak ? ' και αδύναμες ενότητες' : '');
  }
  const shortOf = (cid, title) => (COURSE[cid] && COURSE[cid].short) || title;
  function whenWord(d) {
    if (d === R.today) return 'Σήμερα';
    if (d === plusDays(R.today, 1)) return 'Αύριο';
    const x = dOf(d); return `${WDL[x.getDay()]} ${x.getDate()}/${x.getMonth() + 1}`;
  }

  /* ---------- κεφαλίδα και εβδομάδα ---------- */
  function renderHeader() {
    const n = new Date();
    $('wd').textContent = WDL[n.getDay()];
    $('dt').textContent = `${n.getDate()} ${MG[n.getMonth()]}`;
    $('xp').textContent = `${PROG.xp.toLocaleString('el-GR')} XP`;
  }
  function renderWeek() {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const d = plusDays(R.today, i), x = dOf(d), day = dayOf(d), evs = evsOn(d);
      const marks = [];
      if (evs.some(e => e.kind === 'shift')) marks.push(KIND.shift);
      if (evs.some(e => e.kind === 'exam')) marks.push(KIND.exam);
      if (evs.some(e => e.kind === 'class')) marks.push(KIND.class);
      if (day) [...new Set(day.blocks.map(b => b.cid))].slice(0, 2).forEach(c => marks.push(col(c).c));
      const cls = [d === R.today ? 'today' : '', d === SEL ? 'sel' : '', day && day.rest ? 'rest' : ''].join(' ').trim();
      out.push(`<button class="${cls}" data-d="${d}" aria-pressed="${d === SEL}" aria-label="${whenWord(d)}">
        <span>${i === 0 ? 'Σήμ' : WD3[x.getDay()]}</span><b>${x.getDate()}</b><i>${marks.slice(0, 4).map(c => `<u style="background:${c}"></u>`).join('')}</i></button>`);
    }
    $('wk').innerHTML = out.join('');
    $('wk').querySelectorAll('button').forEach(b => b.onclick = () => { SEL = b.dataset.d; renderWeek(); renderDay(); });
  }

  /* ---------- «τώρα» και «επόμενο» ---------- */
  function renderNow() {
    const nm = nowMin();
    const cur = evsOn(R.today).filter(e => !e.allDay && e.start && e.end && toM(e.start) <= nm && toM(e.end) > nm)[0];
    if (!cur) { $('now').innerHTML = ''; return; }
    const a = toM(cur.start), b = toM(cur.end), left = b - nm;
    const pct = Math.max(2, Math.min(100, Math.round((nm - a) / (b - a) * 100)));
    $('now').innerHTML = `<div class="nowc"><p>Τώρα</p><b>${esc(cur.title)} · τελειώνει σε ${dur(left)}</b>
      <div class="pb"><i style="width:${pct}%;background:${KIND[cur.kind] || KIND.custom}"></i></div></div>`;
  }
  function nextBlock() {
    const nm = nowMin();
    for (const d of R.days) for (const b of d.blocks) {
      if (d.date > R.today || toM(b.end) > nm) return { d: d.date, b };
    }
    return null;
  }
  function renderHero() {
    const nx = nextBlock();
    if (!nx) {
      const left = R.courses.some(c => c.remaining > 1);
      const msg = !IDX ? 'Φορτώνει…' : left ? 'Δεν βρέθηκε χρόνος για διάβασμα τις επόμενες μέρες. Δες τις ώρες και τα ρεπό στις ρυθμίσεις.' : 'Όλα τα μαθήματα του πλάνου είναι έτοιμα.';
      $('hero').innerHTML = `<div class="hero calm"><div class="k">ΠΛΑΝΟ</div><h2>${left || !IDX ? 'Τίποτα προγραμματισμένο' : 'Μπράβο'}</h2><p>${esc(msg)}</p></div>`;
      return;
    }
    const { d, b } = nx, C = col(b.cid), nm = nowMin();
    const a = toM(b.start);
    let k;
    if (d === R.today && a <= nm) k = `ΤΩΡΑ · ΩΣ ΤΙΣ ${b.end}`;
    else if (d === R.today) { const m = a - nm, h = Math.floor(m / 60); k = m < 60 ? `ΣΕ ${m}'` : `ΣΕ ${h} ${h === 1 ? 'ΩΡΑ' : 'ΩΡΕΣ'}${m % 60 ? ` ΚΑΙ ${m % 60}'` : ''}`; }
    else if (d === plusDays(R.today, 1)) k = `ΑΥΡΙΟ · ${b.start}`;
    else { const x = dOf(d); k = `${WDU[x.getDay()]} ${x.getDate()}/${x.getMonth() + 1} · ${b.start}`; }
    if (b.review) k += ' · ΕΠΑΝΑΛΗΨΗ';
    const first = b.items[0], L = first && lec(first.lec);
    let seg = '';
    if (L) {
      const p = PROG.L[L.l.id] || {}, planned = new Set(b.items.filter(i => i.lec === L.l.id).flatMap(i => i.topics));
      const ids = [...Array(L.l.nt)].map((_, i) => i === L.l.nt - 1 ? 'final' : 't' + (i + 1));
      seg = `<div class="seg" aria-hidden="true">${ids.map(t => `<i class="${p[t] != null && p[t] >= 70 ? 'd' : planned.has(t) ? 'p' : ''}"></i>`).join('')}</div>`;
    }
    let line = first ? itemText(first) : '', more = b.items.length > 1 ? `<p>Μετά: ${esc(b.items.slice(1).map(i => itemText(i, true)).join(' · '))}</p>` : '';
    if (b.review) {
      // την παραμονή: τα Boss των διαλέξεων με τη σειρά που θα τα κάνεις, όχι μια μακριά λίστα
      const ns = b.items.filter(i => i.lec && i.topics.includes('final')).map(i => (lec(i.lec) || { l: {} }).l.n).filter(Boolean);
      const unit = L ? L.unit : 'Διάλεξη';
      line = ns.length ? `Boss ${ns.length > 1 ? 'των' : 'της'} ${unit === 'Διάλεξη' ? (ns.length > 1 ? 'διαλέξεων' : 'διάλεξης') : unit === 'Σειρά' ? (ns.length > 1 ? 'σειρών' : 'σειράς') : (ns.length > 1 ? 'ενοτήτων' : 'ενότητας')} ${ns.join(', ')}` : line;
      more = b.items.some(i => !i.topics.includes('final')) ? '<p>και οι ενότητες όπου έχεις κάτω από 70%</p>' : '';
    }
    const lk = firstLec(b);
    $('hero').innerHTML = `<div class="hero" style="background:${C.deep}">
      <div class="k">${esc(k)}</div><h2>${esc(b.title)}</h2>
      <p>${esc(line)}</p>${more}${seg}
      <div class="row"><span class="t">${b.start}–${b.end}</span>${lk ? `<button class="go" style="color:${C.deep}" data-lec="${lk}">Ξεκίνα</button>` : ''}</div></div>`;
    const g = $('hero').querySelector('.go'); if (g) g.onclick = () => openStudy(g.dataset.lec);
  }

  /* ---------- η μέρα (γραμμή ωρών) ---------- */
  function renderDay() {
    const d = SEL, day = dayOf(d), evs = evsOn(d), isToday = d === R.today, nm = isToday ? nowMin() : -1;
    const studyMin = day ? day.blocks.reduce((a, b) => a + toM(b.end) - toM(b.start), 0) : 0;
    $('dayT').textContent = whenWord(d);
    $('daySub').textContent = day && day.rest ? 'χωρίς διάβασμα' : studyMin ? `${dur(studyMin)} διάβασμα` : '';
    // σημειώσεις πάνω από τη γραμμή: ρεπό, αργίες, και αν λείπει το Πρόγραμμα
    const chips = evs.filter(e => e.allDay).map(e => `<span class="chip">${esc(e.title)}</span>`);
    if (day && day.rest) chips.push(`<span class="chip${day.rest === 'εξέταση' ? ' red' : ''}">${day.rest === 'εξέταση' ? 'Μέρα εξέτασης' : day.rest === 'ρεπό' ? 'Ρεπό από διάβασμα' : 'Ύπνος μετά από νυχτερινή'}</span>`);
    let note = chips.length ? `<div class="chips">${chips.join('')}</div>` : '';
    if (!hasPlanner()) note += `<p class="hint">Χωρίς βάρδιες και ωρολόγιο, το πλάνο θεωρεί όλη τη μέρα ελεύθερη. <button data-go="planner">Πέρασέ τα στο Πρόγραμμα</button></p>`;

    // όλα τα γεγονότα με ώρα + τα μπλοκ διαβάσματος
    let items = evs.filter(e => !e.allDay && e.start && e.end).map(e => ({
      s: toM(e.start), e: toM(e.end), title: e.title, meta: `${e.start}–${e.end}${e.meta ? ' · ' + e.meta : ''}`, color: KIND[e.kind] || KIND.custom }));
    (day ? day.blocks : []).forEach(b => items.push({
      s: toM(b.start), e: toM(b.end), title: shortOf(b.cid, b.title) + (b.review ? ' · επανάληψη' : ''),
      meta: `${b.start} · ${b.review ? reviewLine(b) : b.items.map(i => itemText(i, true)).join(' · ')}`, color: col(b.cid).c, lec: firstLec(b) }));
    let earlier = '';
    if (isToday) {
      const gone = items.filter(x => x.e <= nm - 30);
      if (gone.length) earlier = `<p class="earlier">Νωρίτερα: ${gone.map(x => `${esc(x.title)} ${hhmm(x.s)}–${hhmm(x.e)}`).join(', ')}</p>`;
      items = items.filter(x => x.e > nm - 30);
    }
    $('dayNote').innerHTML = note + earlier;
    const go = $('dayNote').querySelector('[data-go]'); if (go) go.onclick = () => openTab('planner');

    if (!items.length) {
      const msg = day && day.rest ? 'Ελεύθερη μέρα.' : isToday ? 'Για σήμερα δεν έχει μείνει τίποτα.' : 'Τίποτα προγραμματισμένο.';
      $('tl').innerHTML = `<p class="empty">${msg}</p>`;
      return;
    }
    items.sort((a, b) => a.s - b.s || a.e - b.e);
    const H = 56;
    let start = Math.floor(Math.min(...items.map(x => x.s)) / 60) * 60;
    if (isToday) start = Math.max(start, Math.floor((nm - 30) / 60) * 60);
    let end = Math.ceil(Math.max(...items.map(x => x.e)) / 60) * 60;
    end = Math.min(1440, Math.max(end, start + 60));
    const y = t => (Math.max(start, Math.min(end, t)) - start) * H / 60;
    // στήλες, μόνο αν δύο γεγονότα πέφτουν το ένα πάνω στο άλλο
    const cols = []; items.forEach(x => { let c = 0; while (cols[c] && cols[c] > x.s) c++; cols[c] = x.e; x.col = c; });
    items.forEach(x => { x.n = Math.max(x.col + 1, 1 + Math.max(0, ...items.filter(o => o !== x && o.s < x.e && o.e > x.s).map(o => o.col))); });
    let h = '';
    for (let t = start; t <= end; t += 60) h += `<div class="hr" style="top:${y(t)}px"><span>${hhmm(t)}</span></div>`;
    for (const x of items) {
      const top = y(x.s) + 1, ht = Math.max(17, y(x.e) - y(x.s) - 3);
      const pos = x.n > 1 ? `left:calc(52px + (100% - 52px) * ${x.col / x.n});right:auto;width:calc((100% - 52px) / ${x.n} - 3px);` : '';
      const cls = ['bk', ht < 40 ? 'sm' : '', x.lec ? 'go' : '', isToday && x.e <= nm ? 'past' : ''].join(' ').replace(/\s+/g, ' ').trim();
      const inner = ht < 40 ? `<b>${hhmm(x.s)} · ${esc(x.title)}</b>` : `<b>${esc(x.title)}</b><span>${esc(x.meta)}</span>`;
      h += x.lec
        ? `<a class="${cls}" href="study/#${x.lec}" data-lec="${x.lec}" style="${vars(x.color)};top:${top}px;height:${ht}px;${pos}">${inner}<em class="pl"><svg viewBox="0 0 12 12"><path d="M3 1.5 9.5 6 3 10.5z"/></svg></em></a>`
        : `<div class="${cls}" style="${vars(x.color)};top:${top}px;height:${ht}px;${pos}">${inner}</div>`;
    }
    if (isToday && nm >= start && nm <= end) h += `<div class="nl" style="top:${y(nm)}px"></div>`;
    $('tl').innerHTML = `<div class="tl" style="height:${y(end) + 8}px">${h}</div>`;
    $('tl').querySelectorAll('a[data-lec]').forEach(a => a.onclick = e => { e.preventDefault(); openStudy(a.dataset.lec); });
  }

  /* ---------- μαθήματα ---------- */
  function renderCourses() {
    const paceTxt = `ως τις ${dm(R.pace)}`;
    $('crsSub').textContent = R.mode === 'exam' ? 'για την εξεταστική' : `στόχος ${dm(R.pace)}`;
    $('banner').textContent = R.mode === 'pace'
      ? `Χωρίς εξεταστική ακόμα: όλες οι διαλέξεις ${paceTxt} (${R.paceSrc}). Με το PDF της στο Πρόγραμμα, το πλάνο πιάνει τις ημερομηνίες.`
      : R.mode === 'mixed' ? `Όπου υπάρχει ημερομηνία εξέτασης, το πλάνο δουλεύει γι' αυτήν. Τα υπόλοιπα πάνε ${paceTxt}.`
        : 'Την παραμονή κάθε εξέτασης το πλάνο βάζει μόνο επανάληψη.';
    $('courses').innerHTML = R.courses.map(c => {
      const C = col(c.cid);
      const when = c.kind === 'pace' ? (c.total ? `${Math.round(c.done / c.total * 100)}%` : '') : `εξέταση ${dm(c.deadline)}${c.examTime ? ' ' + c.examTime : ''}`;
      const left = c.short >= 30 ? `<span class="bad">λείπουν ~${dur(c.short)}</span>` : (c.remaining > 1 ? `μένουν ~${dur(c.remaining)}` : 'έτοιμο');
      let bar = '';
      const co = IDX && IDX.courses.find(x => x.id === c.cid);
      if (co) bar = co.lecs.map(l => {
        const p = PROG.L[l.id] || {}, dn = Math.min(l.nt, Object.keys(p).filter(k => p[k] != null).length);
        return `<i><u style="width:${Math.round(dn / l.nt * 100)}%"></u></i>`;
      }).join('');
      const sub = c.content ? `${c.done}/${c.total} ενότητες · ${left}` : `δικό σου υλικό · ${left}`;
      return `<div class="crs" style="--c:${C.c}"><div class="r1"><b><i></i>${esc(c.title)}</b><em class="${c.kind === 'pace' ? '' : 'ex'}">${when}</em></div>
        ${bar ? `<div class="bar">${bar}</div>` : '<div style="height:6px"></div>'}<div class="r2">${sub}</div></div>`;
    }).join('') || '<p class="empty">Δεν υπάρχουν μαθήματα στο πλάνο. Δες τις ρυθμίσεις.</p>';
    $('warns').innerHTML = R.warnings.filter(w => !/ελεύθερη όλη τη μέρα/.test(w)).map(w => `<p class="warn">${esc(w)}</p>`).join('');
  }

  function renderAll() {
    compute();
    renderHeader(); renderWeek(); renderNow(); renderHero(); renderDay(); renderCourses();
  }

  /* ---------- μπάρα εφαρμογών ---------- */
  const SRC = { planner: 'planner/', study: 'study/', simata: '../simata/', games: '../mallougames/' };
  const TITLE = { planner: 'Πρόγραμμα', study: 'Διάβασμα', simata: 'Σήματα Β', games: 'MallouGames' };
  let TAB = 'today';
  const frame = name => $('v-' + name).querySelector('iframe');
  function rgbOf(c) {
    if (!c) return null;
    if (c[0] === '#') { const h = c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c; return hex(h); }
    const m = c.match(/[\d.]+/g); if (!m || m.length < 3 || (m.length > 3 && +m[3] === 0)) return null;
    return m.slice(0, 3).map(Number);
  }
  function paint(name) {
    // η λωρίδα κάτω από την ώρα του κινητού παίρνει το χρώμα της εφαρμογής, αν είναι σκούρο (αλλιώς χάνονται τα γράμματα της ώρας)
    let c = '#0B0B0D';
    try {
      const doc = frame(name).contentDocument;
      const meta = doc.querySelector('meta[name="theme-color"]');
      const bg = meta ? meta.content : getComputedStyle(doc.body).backgroundColor;
      const rgb = rgbOf(bg);
      if (rgb && (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 < 0.45) c = bg;
    } catch (e) {}
    $('v-' + name).style.background = c;
    if (TAB === name) $('themeColor').content = c;
  }
  function ensureFrame(name, src) {
    let f = frame(name);
    if (f) return f;
    f = document.createElement('iframe');
    f.title = TITLE[name];
    f.setAttribute('allow', 'web-share; clipboard-write; fullscreen; autoplay');
    f.src = src || SRC[name];
    f.addEventListener('load', () => paint(name));
    $('v-' + name).appendChild(f);
    return f;
  }
  function openTab(name, opt) {
    opt = opt || {};
    const again = name === TAB;
    TAB = name;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + name));
    document.querySelectorAll('#tabs button').forEach(b => {
      const on = b.dataset.tab === name; b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (name === 'today') {
      $('themeColor').content = '#0B0B0D';
      if (again) { SEL = null; $('v-today').scrollTo({ top: 0, behavior: 'smooth' }); }
      if (IDX) renderAll();
    } else {
      const existed = !!frame(name);
      const f = ensureFrame(name, opt.src);
      // δεύτερο πάτημα στην ίδια καρτέλα: πίσω στην αρχή της εφαρμογής, όπως στις κανονικές εφαρμογές
      if (existed && again && !opt.keep) f.src = SRC[name];
      paint(name);
    }
    // ιστορικό: από το Σήμερα σε άλλη καρτέλα μπαίνει ένα βήμα, ώστε το «πίσω» του Android να γυρνά στο Σήμερα
    if (!opt.silent) try {
      const url = name === 'today' ? location.pathname : '#' + name;
      if (name !== 'today' && !history.state) history.pushState({ tab: name }, '', url);
      else history.replaceState(name === 'today' ? null : { tab: name }, '', url);
    } catch (e) {}
    if (name === 'today') maybeReload();
  }
  addEventListener('popstate', e => {
    const t = (e.state && e.state.tab) || (SRC[location.hash.slice(1)] ? location.hash.slice(1) : 'today');
    if (t !== TAB) openTab(t, { silent: true, keep: true });
  });
  function openStudy(lecId) {
    const f = frame('study');
    if (!f) { openTab('study', { src: 'study/#' + lecId }); return; }
    openTab('study', { keep: true });
    try { f.contentWindow.location.hash = lecId; } catch (e) { f.src = 'study/#' + lecId; }
  }
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => openTab(b.dataset.tab));

  /* ---------- ρυθμίσεις ---------- */
  function renderSet() {
    const c = MallouPlan.settings(CFG);
    const order = [1, 2, 3, 4, 5, 6, 0];
    const autoEx = {};
    R.courses.forEach(x => { if (x.kind === 'exam') autoEx[x.content ? x.cid : x.plannerTitle] = [x.deadline, x.examTime]; });
    const unmatched = MallouPlan.mapCourses(S, IDX || { courses: [] }).unmatched;
    const examField = (key, label) => autoEx[key]
      ? `<div class="auto">${dm(autoEx[key][0])}${autoEx[key][1] ? ' ' + esc(autoEx[key][1]) : ''}<br><small style="color:var(--mute)">από το Πρόγραμμα</small></div>`
      : `<input type="date" data-exam="${esc(key)}" value="${esc(c.exams[key] || '')}" aria-label="Ημερομηνία εξέτασης ${esc(label)}">`;
    const blocks = [[25, 5], [50, 10], [90, 15]];
    $('setBody').innerHTML = `
      <div class="fld"><span class="lb">Ώρες διάβασμα το πολύ τη μέρα</span>
        <p class="hn">Το πλάνο βάζει όσο χρειάζεται, ποτέ πάνω από αυτό.</p>
        <div class="step"><button data-st="-1" aria-label="Λιγότερες">−</button><output id="maxH">${hoursWord(c.maxH)}</output><button data-st="1" aria-label="Περισσότερες">+</button></div></div>
      <div class="fld"><span class="lb">Μέρες χωρίς διάβασμα</span>
        <p class="hn">Όποια μέρα διαλέξεις μένει ελεύθερη κάθε εβδομάδα.</p>
        <div class="wkd">${order.map(d => `<label><input type="checkbox" data-rest="${d}" ${c.rest.includes(d) ? 'checked' : ''}><span>${WD3[d]}</span></label>`).join('')}</div></div>
      <div class="fld"><label class="tg"><span><b style="font-weight:600">Μετά από νυχτερινή, ρεπό</b><br><span style="font-size:13.5px;color:var(--mute)">Η μέρα που τελειώνει η βάρδια 23–07 μένει για ύπνο.</span></span>
        <input type="checkbox" id="afterNight" ${c.afterNight ? 'checked' : ''}></label></div>
      <div class="fld"><span class="lb">Ώρες που διαβάζεις</span>
        <div class="two"><input type="time" id="from" value="${c.from}" aria-label="Από"><input type="time" id="to" value="${c.to}" aria-label="Έως"></div></div>
      <div class="fld"><span class="lb">Περιθώριο γύρω από βάρδια και σχολή</span>
        <p class="hn">Για μετακίνηση και φαγητό, πριν και μετά.</p>
        <select id="buffer">${[0, 15, 30, 45, 60].map(v => `<option value="${v}" ${c.buffer === v ? 'selected' : ''}>${v ? v + ' λεπτά' : 'χωρίς'}</option>`).join('')}</select></div>
      <div class="fld"><span class="lb">Μπλοκ διαβάσματος</span>
        <select id="block">${blocks.map(([b, k]) => `<option value="${b}" ${c.block === b ? 'selected' : ''}>${b}' και ${k}' διάλειμμα</option>`).join('')}</select></div>
      <div class="fld"><span class="lb">Μαθήματα και εξετάσεις</span>
        <p class="hn">Η ημερομηνία από το PDF της εξεταστικής έχει προτεραιότητα. Μέχρι να βγει, μπορείς να βάλεις δική σου.</p>
        ${(IDX ? IDX.courses : []).map(co => `<div class="cl" style="--c:${col(co.id).c}"><label class="tg"><span class="nm"><i></i><span>${esc(co.title)}<small>${co.lecs.length} ${co.unit === 'Σειρά' ? 'σειρές' : co.unit ? 'ενότητες' : 'διαλέξεις'} · στο πλάνο</small></span></span><input type="checkbox" data-on="${co.id}" ${c.off[co.id] ? '' : 'checked'} aria-label="${esc(co.title)} στο πλάνο"></label>
          <span class="ex">Εξέταση</span>${examField(co.id, co.title)}</div>`).join('')}
      </div>
      <div class="fld"><span class="lb">Στόχος όσο δεν υπάρχει εξεταστική</span>
        <p class="hn">Ως πότε να έχεις τελειώσει τις διαλέξεις. Άδειο: ${esc(R.paceSrc === 'ρύθμιση' ? 'το τέλος του εξαμήνου' : R.paceSrc)} (${dm(R.pace)}).</p>
        <input type="date" id="paceEnd" value="${esc(c.paceEnd || '')}"></div>
      ${unmatched.length ? `<div class="fld"><span class="lb">Άλλα μαθήματα από το Πρόγραμμα</span>
        <p class="hn">Δεν έχουν υλικό στο Διάβασμα. Βάλε πόσες ώρες θες να τους δώσεις συνολικά και μπαίνουν στο πλάνο ως «δικό σου υλικό».</p>
        ${unmatched.map(t => `<div class="cl" style="--c:${OWN.c}"><div class="nm" style="grid-column:1/-1"><i></i><span>${esc(t)}</span></div>
          <span class="ex">Ώρες συνολικά</span><input type="number" min="0" max="200" step="1" inputmode="numeric" data-extra="${esc(t)}" value="${+c.extra[t] || ''}" placeholder="0" aria-label="Ώρες για ${esc(t)}">
          <span class="ex">Εξέταση</span>${examField(t, t)}</div>`).join('')}</div>` : ''}
      <div class="fld"><button class="btn" id="setXfer">Μεταφορά δεδομένων</button></div>
      <div class="fld" style="border:0"><button class="btn" id="resetCfg">Επαναφορά προεπιλογών</button></div>
      <p class="ver" id="ver">Έκδοση …</p>`;
    showVersion();

    const upd = () => { saveCfg(); renderAll(); };
    document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => {
      const v = Math.min(8, Math.max(0.5, (MallouPlan.settings(CFG).maxH || 3) + 0.5 * +b.dataset.st));
      CFG.maxH = v; $('maxH').textContent = hoursWord(v); upd();
    });
    document.querySelectorAll('[data-rest]').forEach(i => i.onchange = () => {
      CFG.rest = [...document.querySelectorAll('[data-rest]:checked')].map(x => +x.dataset.rest); upd();
    });
    $('afterNight').onchange = e => { CFG.afterNight = e.target.checked; upd(); };
    const tchk = () => { const f = $('from').value, t = $('to').value; if (!f || !t || toM(t) - toM(f) < 60) return; CFG.from = f; CFG.to = t; upd(); };
    $('from').onchange = tchk; $('to').onchange = tchk;
    $('buffer').onchange = e => { CFG.buffer = +e.target.value; upd(); };
    $('block').onchange = e => { const b = +e.target.value; CFG.block = b; CFG.brk = b === 25 ? 5 : b === 90 ? 15 : 10; upd(); };
    document.querySelectorAll('[data-on]').forEach(i => i.onchange = () => {
      CFG.off = Object.assign({}, CFG.off); if (i.checked) delete CFG.off[i.dataset.on]; else CFG.off[i.dataset.on] = true; upd();
    });
    document.querySelectorAll('[data-exam]').forEach(i => i.onchange = () => {
      CFG.exams = Object.assign({}, CFG.exams); if (i.value) CFG.exams[i.dataset.exam] = i.value; else delete CFG.exams[i.dataset.exam]; upd();
    });
    document.querySelectorAll('[data-extra]').forEach(i => i.onchange = () => {
      CFG.extra = Object.assign({}, CFG.extra); const v = Math.max(0, Math.min(200, Math.round(+i.value || 0)));
      if (v) CFG.extra[i.dataset.extra] = v; else delete CFG.extra[i.dataset.extra]; upd();
    });
    $('paceEnd').onchange = e => { CFG.paceEnd = e.target.value || ''; upd(); renderSet(); };
    $('setXfer').onclick = () => { closeSheet('set'); openXfer(); };
    $('resetCfg').onclick = () => { if (!confirm('Οι ρυθμίσεις του πλάνου γυρίζουν στις αρχικές. Συνέχεια;')) return; CFG = {}; upd(); renderSet(); };
  }

  /* ---------- φύλλα ---------- */
  let lastFocus = null;
  function openSheet(id, render) {
    lastFocus = document.activeElement;
    render && render();
    $(id).classList.remove('hide'); $(id).scrollTop = 0;
    $('views').setAttribute('aria-hidden', 'true'); $('tabs').setAttribute('aria-hidden', 'true');
    const b = $(id).querySelector('.back'); b && b.focus();
  }
  function closeSheet(id) {
    $(id).classList.add('hide');
    $('views').removeAttribute('aria-hidden'); $('tabs').removeAttribute('aria-hidden');
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  const openXfer = () => openSheet('xfer', () => MallouTransfer.mount($('xferBody'), { from: 'mallou', onImport: () => { renderAll(); } }));
  $('openSet').onclick = $('openSet2').onclick = () => openSheet('set', renderSet);
  $('closeSet').onclick = () => closeSheet('set');
  $('openXfer').onclick = openXfer;
  $('closeXfer').onclick = () => closeSheet('xfer');
  document.addEventListener('keydown', e => { if (e.key === 'Escape') ['set', 'xfer'].forEach(id => { if (!$(id).classList.contains('hide')) closeSheet(id); }); });

  /* ---------- εισαγωγή από σύνδεσμο (#import=MALLOU1:...) ---------- */
  function hashImport() {
    const m = location.hash.match(/^#import=(.+)$/);
    if (!m) return false;
    history.replaceState(null, '', location.pathname);
    try {
      const g = MallouTransfer.importKeys(MallouTransfer.parse(decodeURIComponent(m[1])));
      if (g) alert(`Πέρασαν: ${g.join(', ')}.`);
    } catch (e) { alert('Ο σύνδεσμος δεν είχε σωστά δεδομένα.'); }
    return true;
  }

  /* ---------- εκκίνηση ---------- */
  try { sessionStorage.setItem('mallou.hub', '1'); } catch (e) {}
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  if (!standalone && /iPhone|iPad/.test(navigator.userAgent)) $('install').classList.remove('hide');
  if (!hashImport()) {
    const h = location.hash.replace('#', '');
    const m = h.match(/^study\/([a-z]{3}-\d{2})$/);
    if (m) openStudy(m[1]); else if (SRC[h]) openTab(h, { silent: true });
  }
  fetch('study/data/index.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { IDX = d; renderAll(); });
  // όταν γυρνάς στην εφαρμογή ή αλλάζει η πρόοδος σε άλλη καρτέλα, το πλάνο ξαναϋπολογίζεται
  document.addEventListener('visibilitychange', () => { if (!document.hidden && IDX && TAB === 'today') renderAll(); });
  addEventListener('storage', () => { if (IDX && TAB === 'today') renderAll(); });
  setInterval(() => { if (!document.hidden && IDX && TAB === 'today' && $('set').classList.contains('hide')) renderAll(); }, 60 * 1000);

  /* ---------- αυτόματη ενημέρωση ----------
     Σε κάθε άνοιγμα, σε κάθε επιστροφή στην εφαρμογή και κάθε 30 λεπτά ελέγχει αν υπάρχει νέα έκδοση.
     Μόλις κατέβει όλη, φορτώνει ξανά: αμέσως αν είσαι στο Σήμερα ή αν η εφαρμογή είναι στο παρασκήνιο,
     αλλιώς μόλις γυρίσεις στο Σήμερα, για να μη σε κόψει μέσα σε παιχνίδι ή διάβασμα. */
  const SWOK = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost');
  const hadController = SWOK && !!navigator.serviceWorker.controller;
  function safeToReload() {
    const ae = document.activeElement;
    return TAB === 'today' && $('set').classList.contains('hide') && $('xfer').classList.contains('hide')
      && !(ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName));
  }
  function maybeReload(force) {
    if (!pendingReload) return;
    if (force || document.hidden || safeToReload()) {
      pendingReload = false;
      try { sessionStorage.setItem('mallou.updated', '1'); } catch (e) {}
      location.reload();
    }
  }
  function checkUpdates() {
    if (!SWOK || navigator.onLine === false || Date.now() - lastCheck < 60 * 1000) return;
    lastCheck = Date.now();
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.update().catch(() => {}))).catch(() => {});
  }
  function showVersion() {
    if (!('caches' in window)) return;
    caches.keys().then(ks => {
      const k = ks.find(x => x.startsWith('mallou-')), el = $('ver');
      if (el) el.textContent = k ? `Έκδοση ${k.slice(7)} · ενημερώνεται μόνο του` : 'Ενημερώνεται μόνο του';
    }).catch(() => {});
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, 2600);
  }
  try { if (sessionStorage.getItem('mallou.updated')) { sessionStorage.removeItem('mallou.updated'); setTimeout(() => toast('Το Mallou ενημερώθηκε'), 400); } } catch (e) {}
  if (SWOK) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return; // πρώτη εγκατάσταση, όχι ενημέρωση
      pendingReload = true; maybeReload();
    });
    addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
      navigator.serviceWorker.register('../mallougames/sw.js', { scope: '../mallougames/' }).catch(() => {});
      navigator.serviceWorker.register('../simata/sw.js', { scope: '../simata/', updateViaCache: 'none' }).catch(() => {});
      setTimeout(checkUpdates, 3000);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) maybeReload(); else { checkUpdates(); maybeReload(); }
    });
    addEventListener('focus', checkUpdates);
    addEventListener('online', checkUpdates);
    setInterval(checkUpdates, 30 * 60 * 1000);
  }
  // να μη σβήσει ο browser τα δεδομένα όταν χρειαστεί χώρο (στο iPhone ισχύει κυρίως για το εικονίδιο της οθόνης Αφετηρίας)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {}); } catch (e) {}
})();
