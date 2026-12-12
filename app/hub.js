/* Mallou · η αρχική: σήμερα, εφαρμογές, πλάνο διαβάσματος, ρυθμίσεις και μεταφορά.
   Το `S` είναι global γιατί το διαβάζει το planner/core.js (eventsFor). */
let S = null;

(function () {
  'use strict';
  const KEY_PLAN = 'plan_v1', KEY_STUDY = 'diktya-d1-v1', KEY_CFG = 'mallou.plan';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const WD = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
  const WDL = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
  const MG = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
  const pad = n => String(n).padStart(2, '0');
  const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dOf = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const dm = s => { const d = dOf(s); return `${d.getDate()}/${d.getMonth() + 1}`; };
  const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const hrs = m => {
    m = Math.round(m / 5) * 5;
    const h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? `${h}ω ${r}'` : `${h}ω`) : `${r}'`;
  };
  const hoursWord = h => `${String(h).replace('.', ',')} ${h === 1 ? 'ώρα' : 'ώρες'}`;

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

  let IDX = null, CFG = loadCfg(), PROG = loadProg(), R = null;

  function compute() {
    S = loadS(); PROG = loadProg();
    R = MallouPlan.compute({ S, eventsFor: hasPlanner() ? eventsFor : null, idx: IDX || { courses: [] }, prog: PROG, cfg: CFG, now: new Date() });
    return R;
  }

  /* ---------- κείμενα για διαλέξεις/ενότητες ---------- */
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
  function itemText(it) {
    if (it.kind === 'own') return 'Με το δικό σου υλικό';
    if (it.kind === 'free') return it.title;
    const L = lec(it.lec);
    // στα μαθήματα όπου ο τίτλος είναι απλώς «Διάλεξη 3», δεν τον γράφουμε δύο φορές
    const head = L ? (/^(Διάλεξη|Ενότητα|Σειρά)\s*\d+$/i.test(L.l.title.trim()) ? `${L.unit} ${L.l.n}` : `${L.unit} ${L.l.n} · ${L.l.title}`) : it.title;
    if (it.kind === 'review') return `Επανάληψη: ${head}, ${topicsText(it.topics)}${it.scores && it.scores.length ? ` (${it.scores.map(s => s + '%').join(', ')})` : ''}`;
    if (it.kind === 'weak') return `Ξανά: ${head}, ${topicsText(it.topics)} (${it.scores.map(s => s + '%').join(', ')})`;
    return `${head}, ${topicsText(it.topics)}${it.part ? ' (μέρος)' : ''}`;
  }
  const firstLec = b => (b.items.find(i => i.lec) || {}).lec || null;
  const short = t => t.replace(/ και Επιστημονικός Προγραμματισμός$/, '').replace(/ και Δομές Δεδομένων$/, ' & ΔΔ');

  /* ---------- σήμερα ---------- */
  const TAG = { shift: 'Βάρδια', class: 'Σχολή', exam: 'Εξέταση', study: 'Διάβασμα', out: 'Έξοδος', custom: 'Δικό μου', off: 'Ρεπό', hol: 'Αργία' };
  function renderToday() {
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    $('date').innerHTML = `Mallou · <b>${WDL[now.getDay()]} ${now.getDate()} ${MG[now.getMonth()]}</b>`;
    const day = R.days[0];
    let evs = [];
    if (hasPlanner()) { try { evs = eventsFor(R.today) || []; } catch (e) { evs = []; } }
    const rows = [];
    evs.filter(e => e.allDay).forEach(e => rows.push(`<div class="ev all"><div class="b"><b>${esc(e.title)}</b></div><div class="tag">${TAG[e.kind] || ''}</div></div>`));
    const timed = evs.filter(e => !e.allDay).map(e => ({ s: e.start, e: e.end, ev: e }))
      .concat((day ? day.blocks : []).map(b => ({ s: b.start, e: b.end, b })))
      .sort((a, b) => a.s.localeCompare(b.s) || a.e.localeCompare(b.e));
    for (const x of timed) {
      const past = (x.e === '24:00' ? 1440 : toM(x.e)) <= nowM;
      if (x.b) {
        const l = firstLec(x.b);
        rows.push(`<div class="ev study${past ? ' past' : ''}"><div class="t">${x.s}–${x.e}</div>
          <div class="b"><b>${esc(short(x.b.title))}${x.b.review ? ' · επανάληψη' : ''}</b>${x.b.items.map(i => `<span>${esc(itemText(i))}</span>`).join('')}</div>
          ${l ? `<a class="go" href="study/#${l}" aria-label="Ξεκίνα ${esc(x.b.title)}">Πάμε<svg viewBox="0 0 12 12"><path d="M3 1.5 9.5 6 3 10.5z" fill="currentColor"/></svg></a>` : '<div></div>'}</div>`);
      } else {
        const e = x.ev;
        rows.push(`<div class="ev ${e.kind}${past ? ' past' : ''}"><div class="t">${e.start}–${e.end === '24:00' ? '24:00' : e.end}</div>
          <div class="b"><b>${esc(e.title)}</b>${e.meta ? `<span>${esc(e.meta)}</span>` : ''}</div><div class="tag">${TAG[e.kind] || ''}</div></div>`);
      }
    }
    let foot = '';
    if (day && !day.blocks.length) {
      const any = R.courses.some(c => c.remaining > 1);
      if (day.rest) foot = `Σήμερα χωρίς διάβασμα (${esc(day.rest)}).`;
      else if (!any) foot = IDX ? 'Όλα τα μαθήματα του πλάνου είναι τελειωμένα. Μπράβο.' : '';
      else if (!day.cap) foot = nowM > toM(R.cfg.to) - 25 ? 'Για σήμερα τέλος. Το πλάνο συνεχίζει αύριο.' : 'Σήμερα δεν βρέθηκε κενό για διάβασμα.';
      else foot = 'Είσαι μπροστά στο πλάνο, σήμερα δεν χρειάζεται διάβασμα.';
    }
    if (!hasPlanner()) foot += (foot ? ' ' : '') + 'Πέρασε βάρδιες και ωρολόγιο στο <a href="planner/">Πρόγραμμα</a> για να μπαίνει το διάβασμα στα κενά σου.';
    $('today').innerHTML = rows.join('') + (foot ? `<p class="empty">${foot}</p>` : '') || '<p class="empty">Τίποτα για σήμερα.</p>';
  }

  /* ---------- εφαρμογές ---------- */
  function renderApps() {
    if (IDX) {
      let tot = 0, dn = 0;
      IDX.courses.forEach(c => c.lecs.forEach(l => { if (!l.ready) return; tot += l.nt; const p = PROG.L[l.id] || {}; dn += Math.min(l.nt, Object.keys(p).filter(k => p[k] != null).length); }));
      $('subStudy').textContent = `${tot ? Math.round(dn / tot * 100) : 0}% · ${PROG.xp.toLocaleString('el-GR')} XP`;
    }
    if (hasPlanner()) {
      const nowM = new Date().getHours() * 60 + new Date().getMinutes();
      let evs = []; try { evs = eventsFor(R.today).filter(e => !e.allDay); } catch (e) {}
      const next = evs.find(e => (e.end === '24:00' ? 1440 : toM(e.end)) > nowM);
      $('subPlan').textContent = next ? `${next.start} ${TAG[next.kind] ? TAG[next.kind].toLowerCase() : ''}`.trim() : 'Τίποτα άλλο σήμερα';
    } else $('subPlan').textContent = 'Πέρασε τα αρχεία σου';
  }

  /* ---------- πλάνο ---------- */
  function renderPlan() {
    const paceTxt = `ως τις <b>${dm(R.pace)}</b> (${esc(R.paceSrc)})`;
    let head = '';
    if (R.mode === 'pace') head = `Η εξεταστική δεν έχει βγει ακόμα. Στόχος: όλες οι διαλέξεις ${paceTxt}. Μόλις περάσεις το PDF της εξεταστικής στο Πρόγραμμα, το πλάνο πιάνει μόνο του τις ημερομηνίες.`;
    else if (R.mode === 'mixed') head = `Όπου υπάρχει ημερομηνία εξέτασης, το πλάνο δουλεύει γι' αυτήν. Τα υπόλοιπα μαθήματα πάνε ${paceTxt}.`;
    else head = 'Το πλάνο δουλεύει για τις εξετάσεις σου. Την παραμονή κάθε εξέτασης κάνεις μόνο επανάληψη.';
    $('planHead').innerHTML = `<div class="banner">${head}</div>`;
    $('courses').innerHTML = R.courses.map(c => {
      const pct = c.total ? Math.round(c.done / c.total * 100) : 0;
      const when = c.kind === 'pace' ? `στόχος ${dm(c.deadline)}` : `εξέταση ${dm(c.deadline)}${c.examTime ? ' ' + c.examTime : ''}`;
      const left = c.short >= 30 ? `<span class="bad">λείπουν ~${hrs(c.short)}</span>`
        : (c.remaining > 1 ? `μένουν ~${hrs(c.remaining)}` : 'όλα έτοιμα');
      const sub = c.content ? `${c.done}/${c.total} ενότητες · ${left}` : `δικό σου υλικό · ${left}`;
      return `<div class="crs"><div class="r1"><b>${esc(c.title)}</b><em class="${c.kind === 'pace' ? '' : 'ex'}">${when}</em></div>
        ${c.content ? `<div class="bar"><i style="width:${pct}%"></i></div>` : '<div style="height:6px"></div>'}<div class="r2">${sub}</div></div>`;
    }).join('') || '<p class="empty">Δεν υπάρχουν μαθήματα στο πλάνο. Δες τις ρυθμίσεις.</p>';
    $('warns').innerHTML = R.warnings.map(w => `<p class="warn">${esc(w)}</p>`).join('');
  }

  function renderDays() {
    const open = new Set([...document.querySelectorAll('.day.open')].map(x => x.dataset.d));
    const list = R.days.slice(1, 15);
    $('days').innerHTML = list.map(d => {
      const dd = dOf(d.date);
      const per = {};
      d.blocks.forEach(b => { per[b.title] = (per[b.title] || 0) + toM(b.end) - toM(b.start); });
      const chips = Object.keys(per).map(t => `<span class="chip">${esc(short(t))}<u>${hrs(per[t])}</u></span>`).join('');
      const s = d.rest ? `<i>${esc(d.rest)}</i>` : (chips || '<i>—</i>');
      const rev = d.blocks.some(b => b.review);
      const det = d.blocks.map(b => `<div class="ln"><b>${b.start}–${b.end}</b>${esc(short(b.title))}${b.review ? ' · επανάληψη' : ''}<br><span>${b.items.map(i => esc(itemText(i))).join(' · ')}</span></div>`).join('');
      return `<div class="day${open.has(d.date) ? ' open' : ''}" data-d="${d.date}"><button ${d.blocks.length ? '' : 'disabled'} aria-expanded="${open.has(d.date)}">
        <span class="d">${WD[dd.getDay()]} ${dd.getDate()}/${dd.getMonth() + 1}</span><span class="s">${rev ? '<i>Επανάληψη · </i>' : ''}${s}</span>
        <span class="ch">${d.blocks.length ? '›' : ''}</span></button><div class="det">${det}</div></div>`;
    }).join('');
    document.querySelectorAll('.day>button').forEach(b => b.onclick = () => {
      const p = b.parentElement; p.classList.toggle('open'); b.setAttribute('aria-expanded', p.classList.contains('open'));
    });
  }

  function renderAll() {
    compute();
    renderToday(); renderApps(); renderPlan(); renderDays();
  }

  /* ---------- ρυθμίσεις ---------- */
  function renderSet() {
    const c = MallouPlan.settings(CFG);
    const order = [1, 2, 3, 4, 5, 6, 0];
    const autoEx = {};
    R.courses.forEach(x => { if (x.kind === 'exam') autoEx[x.content ? x.cid : x.plannerTitle] = x.deadline + (x.examTime ? ' ' + x.examTime : ''); });
    const unmatched = MallouPlan.mapCourses(S, IDX || { courses: [] }).unmatched;
    const examField = (key, label) => autoEx[key]
      ? `<div class="auto">${esc(dm(autoEx[key].slice(0, 10)))}${autoEx[key].length > 10 ? ' ' + esc(autoEx[key].slice(11)) : ''}<br><small style="color:var(--mute)">από το Πρόγραμμα</small></div>`
      : `<input type="date" data-exam="${esc(key)}" value="${esc(c.exams[key] || '')}" aria-label="Ημερομηνία εξέτασης ${esc(label)}">`;
    const blocks = [[25, 5], [50, 10], [90, 15]];
    $('setBody').innerHTML = `
      <div class="fld"><span class="lb">Ώρες διάβασμα το πολύ τη μέρα</span>
        <p class="hint">Το πλάνο βάζει όσο χρειάζεται, ποτέ πάνω από αυτό.</p>
        <div class="step"><button data-st="-1" aria-label="Λιγότερες">−</button><output id="maxH">${hoursWord(c.maxH)}</output><button data-st="1" aria-label="Περισσότερες">+</button></div></div>
      <div class="fld"><span class="lb">Μέρες χωρίς διάβασμα</span>
        <p class="hint">Όποια μέρα διαλέξεις μένει ελεύθερη κάθε εβδομάδα.</p>
        <div class="wk">${order.map(d => `<label><input type="checkbox" data-rest="${d}" ${c.rest.includes(d) ? 'checked' : ''}><span>${WD[d]}</span></label>`).join('')}</div></div>
      <div class="fld"><label class="tg"><span><b style="font-weight:600">Μετά από νυχτερινή, ρεπό</b><br><span class="mute" style="font-size:13.5px;font-weight:400">Η μέρα που τελειώνει η βάρδια 23–07 μένει για ύπνο.</span></span>
        <input type="checkbox" id="afterNight" ${c.afterNight ? 'checked' : ''}></label></div>
      <div class="fld"><span class="lb">Ώρες που διαβάζεις</span>
        <div class="two"><input type="time" id="from" value="${c.from}" aria-label="Από"><input type="time" id="to" value="${c.to}" aria-label="Έως"></div></div>
      <div class="fld"><span class="lb">Περιθώριο γύρω από βάρδια και σχολή</span>
        <p class="hint">Για μετακίνηση και φαγητό, πριν και μετά.</p>
        <select id="buffer">${[0, 15, 30, 45, 60].map(v => `<option value="${v}" ${c.buffer === v ? 'selected' : ''}>${v ? v + ' λεπτά' : 'χωρίς'}</option>`).join('')}</select></div>
      <div class="fld"><span class="lb">Μπλοκ διαβάσματος</span>
        <select id="block">${blocks.map(([b, k]) => `<option value="${b}" ${c.block === b ? 'selected' : ''}>${b}' και ${k}' διάλειμμα</option>`).join('')}</select></div>
      <div class="fld"><span class="lb">Μαθήματα και εξετάσεις</span>
        <p class="hint">Η ημερομηνία από το PDF της εξεταστικής έχει προτεραιότητα. Μέχρι να βγει, μπορείς να βάλεις δική σου.</p>
        ${(IDX ? IDX.courses : []).map(co => `<div class="cl"><label class="tg"><span class="nm">${esc(co.title)}<small>${co.lecs.length} ${co.unit ? (co.unit === 'Σειρά' ? 'σειρές' : 'ενότητες') : 'διαλέξεις'} · στο πλάνο</small></span><input type="checkbox" data-on="${co.id}" ${c.off[co.id] ? '' : 'checked'} aria-label="${esc(co.title)} στο πλάνο"></label>
          <span class="ex">Εξέταση</span>${examField(co.id, co.title)}</div>`).join('')}
      </div>
      <div class="fld"><span class="lb">Στόχος όσο δεν υπάρχει εξεταστική</span>
        <p class="hint">Ως πότε να έχεις τελειώσει τις διαλέξεις. Άδειο: ${esc(R.paceSrc === 'ρύθμιση' ? 'το τέλος του εξαμήνου' : R.paceSrc)} (${dm(R.pace)}).</p>
        <input type="date" id="paceEnd" value="${esc(c.paceEnd || '')}"></div>
      ${unmatched.length ? `<div class="fld"><span class="lb">Άλλα μαθήματα από το Πρόγραμμα</span>
        <p class="hint">Δεν έχουν υλικό στο Διάβασμα. Βάλε πόσες ώρες θες να τους δώσεις συνολικά και μπαίνουν στο πλάνο ως «δικό σου υλικό».</p>
        ${unmatched.map(t => `<div class="cl"><div class="nm" style="grid-column:1/-1">${esc(t)}</div>
          <span class="ex">Ώρες συνολικά</span><input type="number" min="0" max="200" step="1" inputmode="numeric" data-extra="${esc(t)}" value="${+c.extra[t] || ''}" placeholder="0" aria-label="Ώρες για ${esc(t)}">
          <span class="ex">Εξέταση</span>${examField(t, t)}</div>`).join('')}</div>` : ''}
      <div class="fld" style="border:0"><button class="btn" id="resetCfg">Επαναφορά προεπιλογών</button></div>`;

    const upd = () => { saveCfg(); renderAll(); };
    document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => {
      const v = Math.min(8, Math.max(0.5, (MallouPlan.settings(CFG).maxH || 3) + 0.5 * +b.dataset.st));
      CFG.maxH = v; $('maxH').textContent = hoursWord(v); upd();
    });
    document.querySelectorAll('[data-rest]').forEach(i => i.onchange = () => {
      CFG.rest = [...document.querySelectorAll('[data-rest]:checked')].map(x => +x.dataset.rest); upd();
    });
    $('afterNight').onchange = e => { CFG.afterNight = e.target.checked; upd(); };
    const tchk = () => {
      const f = $('from').value, t = $('to').value;
      if (!f || !t || toM(t) - toM(f) < 60) return;
      CFG.from = f; CFG.to = t; upd();
    };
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
    $('resetCfg').onclick = () => { if (!confirm('Οι ρυθμίσεις του πλάνου γυρίζουν στις αρχικές. Συνέχεια;')) return; CFG = {}; upd(); renderSet(); };
  }

  /* ---------- φύλλα ---------- */
  let lastFocus = null;
  function openSheet(id, render) {
    lastFocus = document.activeElement;
    render && render();
    $(id).classList.remove('hide'); $('home').setAttribute('aria-hidden', 'true');
    $(id).scrollTop = 0; document.body.style.overflow = 'hidden';
    const b = $(id).querySelector('.hd button'); b && b.focus();
  }
  function closeSheet(id) {
    $(id).classList.add('hide'); $('home').removeAttribute('aria-hidden'); document.body.style.overflow = '';
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  $('openSet').onclick = $('openSet2').onclick = () => openSheet('set', renderSet);
  $('closeSet').onclick = () => closeSheet('set');
  $('openXfer').onclick = () => openSheet('xfer', () => MallouTransfer.mount($('xferBody'), { from: 'mallou', onImport: () => { renderAll(); } }));
  $('closeXfer').onclick = () => closeSheet('xfer');
  document.addEventListener('keydown', e => { if (e.key === 'Escape') ['set', 'xfer'].forEach(id => { if (!$(id).classList.contains('hide')) closeSheet(id); }); });

  /* ---------- εισαγωγή από σύνδεσμο (#import=MALLOU1:...) ---------- */
  function hashImport() {
    const m = location.hash.match(/^#import=(.+)$/);
    if (!m) return;
    history.replaceState(null, '', location.pathname);
    try {
      const keys = MallouTransfer.parse(decodeURIComponent(m[1]));
      const g = MallouTransfer.importKeys(keys);
      if (g) alert(`Πέρασαν: ${g.join(', ')}.`);
    } catch (e) { alert('Ο σύνδεσμος δεν είχε σωστά δεδομένα.'); }
  }

  /* ---------- εκκίνηση ---------- */
  document.querySelectorAll('[data-app]').forEach(a => a.addEventListener('click', () => { try { sessionStorage.setItem('mallou.hub', '1'); } catch (e) {} }));
  try { sessionStorage.setItem('mallou.hub', '1'); } catch (e) {}
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  if (!standalone && /iPhone|iPad/.test(navigator.userAgent)) $('install').classList.remove('hide');

  hashImport();
  fetch('study/data/index.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => {
    IDX = d; renderAll();
  });
  // όταν γυρνάς στην αρχική (π.χ. από το Διάβασμα), το πλάνο ξαναϋπολογίζεται
  addEventListener('pageshow', e => { if (e.persisted && IDX) renderAll(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && IDX) renderAll(); });
  setInterval(() => { if (!document.hidden && IDX && $('set').classList.contains('hide')) renderAll(); }, 5 * 60 * 1000);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
      // και τα άλλα δύο apps, ώστε να ανοίγουν offline και από εδώ
      navigator.serviceWorker.register('../mallougames/sw.js', { scope: '../mallougames/' }).catch(() => {});
      navigator.serviceWorker.register('../simata/sw.js', { scope: '../simata/', updateViaCache: 'none' }).catch(() => {});
    });
  }
})();
