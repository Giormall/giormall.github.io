/* Mallou · μηχανή του πλάνου διαβάσματος.
   Παίρνει: τα γεγονότα κάθε μέρας από το Πρόγραμμα (βάρδιες, σχολή, εξετάσεις), την πρόοδο από το Διάβασμα
   και τις ρυθμίσεις, και βγάζει για κάθε μέρα μπλοκ διαβάσματος στα κενά.
   Δεν αποθηκεύει τίποτα: ξαναϋπολογίζεται σε κάθε άνοιγμα, άρα προσαρμόζεται μόνο του στην πρόοδο.
   Τρέχει και στο browser (window.MallouPlan) και στο node (για τα tests). */
(function (root) {
  'use strict';

  const DEFAULTS = {
    maxH: 3,            // ώρες το πολύ τη μέρα
    rest: [],           // μέρες της εβδομάδας χωρίς διάβασμα (0 = Κυριακή)
    afterNight: true,   // η μέρα που τελειώνει νυχτερινή βάρδια μένει για ύπνο
    from: '09:00', to: '22:00',
    buffer: 30,         // περιθώριο πριν και μετά από βάρδια, μάθημα, εξέταση
    block: 50, brk: 10, // μήκος μπλοκ και διάλειμμα
    off: {},            // μαθήματα που δεν μπαίνουν στο πλάνο {dik:true}
    exams: {},          // χειροκίνητες ημερομηνίες εξέτασης {dik:'2027-02-03', 'ΜΑΘΗΜΑΤΙΚΑ Ι':'...'}
    paceEnd: '',        // στόχος όταν δεν υπάρχει εξεταστική
    extra: {}           // μαθήματα χωρίς υλικό στο Διάβασμα: {'ΜΑΘΗΜΑΤΙΚΑ Ι': ώρες}
  };

  const MIN_BLOCK = 25;   // κενό μικρότερο από αυτό δεν γεμίζει
  const MIN_SHARE = 45;   // όταν ένα μάθημα παίρνει χρόνο σε μια μέρα, παίρνει τουλάχιστον τόσο
  const HORIZON = 120;    // μέρες μπροστά, το πολύ
  const WEAK = 70;        // ενότητα κάτω από αυτό το σκορ θέλει επανάληψη

  // Ποιο μάθημα του Προγράμματος είναι ποιο μάθημα του Διαβάσματος (πάνω σε κείμενο χωρίς τόνους, κεφαλαία).
  // Το \b της JS δεν πιάνει ελληνικά, γι' αυτό το «τέλος λέξης» γράφεται με lookahead.
  const MATCH = {
    dik: /ΔΙΚΤΥΑ ΥΠΟΛΟΓΙΣΤΩΝ(?!\s*(ΙΙ|II)(?![Α-ΩA-Z]))/,
    sim: /ΣΗΜΑΤΑ ΚΑΙ ΣΥΣΤΗΜΑΤΑ/,
    ari: /ΑΡΙΘΜΗΤΙΚΗ ΑΝΑΛΥΣΗ/,
    psi: /ΨΗΦΙΑΚΑ ΚΥΚΛΩΜΑΤΑ/,
    les: /ΛΕΙΤΟΥΡΓΙΚΑ ΣΥΣΤΗΜΑΤΑ\s*(ΙΙ|II)(?![Α-ΩA-Z])/,
    alg: /ΑΛΓΟΡΙΘΜΟΙ/
  };

  const norm = s => (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\u03c2/g, '\u03c3').toUpperCase().replace(/\s+/g, ' ').trim();
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const hm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  const daysBetween = (a, b) => Math.round((fromIso(b) - fromIso(a)) / 864e5);
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

  function settings(cfg) {
    const c = Object.assign({}, DEFAULTS, cfg || {});
    c.maxH = Math.min(12, Math.max(0, +c.maxH || 0));
    c.buffer = Math.max(0, +c.buffer || 0);
    c.block = Math.min(180, Math.max(MIN_BLOCK, +c.block || 50));
    c.brk = Math.max(0, +c.brk || 0);
    if (!/^\d\d:\d\d$/.test(c.from)) c.from = DEFAULTS.from;
    if (!/^\d\d:\d\d$/.test(c.to)) c.to = DEFAULTS.to;
    if (mins(c.to) <= mins(c.from)) { c.from = DEFAULTS.from; c.to = DEFAULTS.to; }
    c.rest = Array.isArray(c.rest) ? c.rest.map(Number) : [];
    c.off = c.off || {}; c.exams = c.exams || {}; c.extra = c.extra || {};
    return c;
  }

  /* Λεπτά ανά ενότητα: θεωρία + ασκήσεις, από τα νούμερα του index (nt ενότητες μαζί με το Boss, nq ασκήσεις). */
  function lectureMinutes(l) { return l.nt * 4 + l.nq * 1.5; }

  /* Ποια μαθήματα του Προγράμματος αντιστοιχούν στα μαθήματα του Διαβάσματος. */
  function mapCourses(S, idx) {
    const mine = (S && Array.isArray(S.myCourses)) ? S.myCourses : [];
    const byCid = {}, unmatched = [];
    for (const title of mine) {
      const n = norm(title);
      const cid = Object.keys(MATCH).find(k => MATCH[k].test(n) && idx.courses.some(c => c.id === k));
      if (cid && !byCid[cid]) byCid[cid] = title; else if (!cid) unmatched.push(title);
    }
    return { byCid, unmatched };
  }

  /* Η επόμενη εξέταση ενός μαθήματος από το Πρόγραμμα (PDF εξεταστικής). */
  function examFor(S, title, today) {
    if (!S || !Array.isArray(S.exams) || !title) return null;
    return S.exams.filter(e => e && e.title === title && isDate(e.date) && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''))[0] || null;
  }

  /* Η «ουρά» δουλειάς ενός μαθήματος: νέες ενότητες με τη σειρά των διαλέξεων, και αδύναμες (σκορ < 70%) για επανάληψη. */
  function buildQueue(course, prog) {
    const L = (prog && prog.L) || {};
    const fresh = [], weak = [];
    let total = 0, done = 0;
    course.lecs.forEach(l => {
      if (!l.ready) return;
      const per = lectureMinutes(l) / l.nt, p = L[l.id] || {};
      // τα id των ενοτήτων είναι t1..t(n-1) και final· το index ξέρει μόνο το πλήθος
      for (let i = 1; i <= l.nt; i++) {
        const tid = i === l.nt ? 'final' : 't' + i;
        const sc = p[tid];
        total++;
        const base = { lec: l.id, n: l.n, title: l.title, tid, idx: i };
        if (sc == null) fresh.push(Object.assign(base, { kind: 'new', left: per }));
        else {
          done++;
          if (sc < WEAK) weak.push(Object.assign(base, { kind: 'weak', score: sc, left: per * 0.5 }));
        }
      }
    });
    weak.sort((a, b) => a.score - b.score);
    return { fresh, weak, total, done };
  }

  const qMinutes = q => q.fresh.concat(q.weak).reduce((a, u) => a + u.left, 0);

  /* Παίρνει «m» λεπτά δουλειάς από την ουρά: πρώτα ως 40% αδύναμες, μετά νέες, μετά ό,τι αδύναμο έμεινε. */
  function take(q, m) {
    const out = [];
    const pull = (list, budget) => {
      let used = 0;
      while (list.length && used < budget - 0.01) {
        const u = list[0], t = Math.min(u.left, budget - used);
        out.push(Object.assign({}, u, { min: t, part: t < u.left - 0.01 }));
        u.left -= t; used += t;
        if (u.left <= 0.01) list.shift();
      }
      return used;
    };
    let used = pull(q.weak, m * 0.4);
    used += pull(q.fresh, m - used);
    used += pull(q.weak, m - used);
    return { items: out, used };
  }

  /* Ελεύθερα κενά μιας μέρας μέσα στις ώρες διαβάσματος, με περιθώριο γύρω από κάθε γεγονός. */
  function windowsFor(evs, c, startMin) {
    const lo = Math.max(mins(c.from), startMin || 0), hi = mins(c.to);
    if (hi - lo < MIN_BLOCK) return [];
    const busy = evs.filter(e => !e.allDay && e.start && e.end)
      .map(e => [mins(e.start) - c.buffer, (e.end === '24:00' ? 1440 : mins(e.end)) + c.buffer])
      .sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const s of busy) {
      const last = merged[merged.length - 1];
      if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]); else merged.push(s.slice());
    }
    const out = []; let p = lo;
    for (const [a, b] of merged) {
      if (a > p) out.push([p, Math.min(a, hi)]);
      p = Math.max(p, b);
      if (p >= hi) break;
    }
    if (p < hi) out.push([p, hi]);
    return out.filter(w => w[1] - w[0] >= MIN_BLOCK);
  }

  /* Γιατί μια μέρα μένει χωρίς διάβασμα (ή null). */
  function restReason(dateIso, evs, c, examDays) {
    if (evs.some(e => e.kind === 'exam') || (examDays && examDays.has(dateIso))) return 'εξέταση';
    if (c.rest.includes(fromIso(dateIso).getDay())) return 'ρεπό';
    if (c.afterNight && evs.some(e => e.kind === 'shift' && e.start === '00:00' && mins(e.end) <= 9 * 60))
      return 'μετά από νυχτερινή';
    return null;
  }

  /* Βάζει τα λεπτά κάθε μαθήματος σε μπλοκ μέσα στα κενά. Επιστρέφει τα μπλοκ και πόσα λεπτά χώρεσαν ανά μάθημα. */
  function place(windows, wants, c) {
    const free = windows.map(w => ({ a: w[0], b: w[1] }));
    const blocks = [], got = {};
    let wi = 0;
    for (const w of wants) {
      let need = Math.round(w.min / 5) * 5;
      got[w.cid] = 0;
      while (need >= 15 && wi < free.length) {
        const f = free[wi], room = f.b - f.a;
        if (room < Math.min(MIN_BLOCK, need)) { wi++; continue; }
        let len = Math.min(c.block, need, room);
        if (need - len > 0 && need - len < 20 && room >= need) len = need; // όχι ουρές κάτω από 20'
        blocks.push({ start: f.a, end: f.a + len, cid: w.cid });
        got[w.cid] += len; need -= len;
        f.a += len + c.brk;
        if (f.b - f.a < MIN_BLOCK) wi++;
      }
    }
    return { blocks, got };
  }

  /**
   * compute({S, eventsFor, idx, prog, cfg, now}) → { today, days, courses, warnings, mode }
   *  S          κατάσταση του Προγράμματος (plan_v1) ή null
   *  eventsFor  (dateIso) → γεγονότα της μέρας (από το core του Προγράμματος) ή null
   *  idx        data/index.json του Διαβάσματος
   *  prog       η πρόοδος του Διαβάσματος ({xp, L:{...}})
   */
  function compute(opt) {
    const c = settings(opt.cfg);
    const now = opt.now || new Date();
    const today = iso(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const S = opt.S || null, idx = opt.idx || { courses: [] }, prog = opt.prog || { L: {} };
    const evf = typeof opt.eventsFor === 'function' ? opt.eventsFor : () => [];
    const warnings = [];
    const { byCid, unmatched } = mapCourses(S, idx);
    const hasPlanner = !!(S && (S.shifts && S.shifts.length || S.timetable));

    // στόχος χωρίς εξεταστική: η ρύθμιση, αλλιώς το τέλος του εξαμήνου από το Πρόγραμμα, αλλιώς σε 6 εβδομάδες
    let pace = isDate(c.paceEnd) && c.paceEnd > today ? c.paceEnd : '';
    let paceSrc = pace ? 'ρύθμιση' : '';
    if (!pace && S && S.terms && S.semester && S.terms[S.semester] && isDate(S.terms[S.semester].end)
        && S.terms[S.semester].end > today) { pace = S.terms[S.semester].end; paceSrc = 'τέλος εξαμήνου'; }
    if (!pace) { pace = addDays(today, 42); paceSrc = 'σε 6 εβδομάδες'; }

    // τα μαθήματα του πλάνου
    const courses = [];
    for (const co of idx.courses) {
      if (c.off[co.id]) continue;
      const title = byCid[co.id] || null;
      const ex = examFor(S, title, today);
      let deadline, kind, examTime = null;
      if (ex) { deadline = ex.date; kind = 'exam'; examTime = ex.start || null; }
      else if (isDate(c.exams[co.id]) && c.exams[co.id] >= today) { deadline = c.exams[co.id]; kind = 'manual'; }
      else { deadline = pace; kind = 'pace'; }
      const q = buildQueue(co, prog);
      courses.push({ cid: co.id, title: co.title, plannerTitle: title, deadline, kind, examTime,
        q, total: q.total, done: q.done, remaining: qMinutes(q), planned: 0, review: 0, content: true });
    }
    // μαθήματα με εξέταση αλλά χωρίς υλικό στο Διάβασμα: μπαίνουν μόνο αν τους δώσεις ώρες
    for (const title of unmatched) {
      const hrs = +c.extra[title] || 0;
      if (hrs <= 0 || c.off[title]) continue;
      const ex = examFor(S, title, today);
      let deadline = null, kind = null, examTime = null;
      if (ex) { deadline = ex.date; kind = 'exam'; examTime = ex.start || null; }
      else if (isDate(c.exams[title]) && c.exams[title] >= today) { deadline = c.exams[title]; kind = 'manual'; }
      if (!deadline) continue;
      const units = [];
      for (let m = hrs * 60, i = 1; m > 0; m -= 30, i++) units.push({ kind: 'own', lec: null, tid: null, title, idx: i, left: Math.min(30, m) });
      const q = { fresh: units, weak: [], total: 0, done: 0 };
      courses.push({ cid: 'x:' + title, title, plannerTitle: title, deadline, kind, examTime,
        q, total: 0, done: 0, remaining: hrs * 60, planned: 0, review: 0, content: false });
    }

    const live = courses.filter(x => x.remaining > 0.5 || x.kind === 'exam' || x.kind === 'manual');
    const last = live.reduce((m, x) => (x.deadline > m ? x.deadline : m), today);
    const end = addDays(today, Math.min(HORIZON, Math.max(0, daysBetween(today, last))));

    // πρώτα το κενό κάθε μέρας, για να ξέρουμε πόσες μέρες διαβάσματος έχει κάθε μάθημα ως την εξέτασή του
    const examDays = new Set(courses.filter(x => x.kind === 'exam' || x.kind === 'manual').map(x => x.deadline));
    const days = [];
    for (let d = today; d <= end; d = addDays(d, 1)) {
      let evs = [];
      try { evs = evf(d) || []; } catch (e) { evs = []; }
      const rest = restReason(d, evs, c, examDays);
      const win = rest ? [] : windowsFor(evs, c, d === today ? Math.ceil((nowMin + 5) / 15) * 15 : 0);
      const room = win.reduce((a, w) => a + w[1] - w[0], 0);
      const cap = rest ? 0 : Math.min(c.maxH * 60, room);
      days.push({ date: d, evs, rest, win, cap: cap >= MIN_BLOCK ? cap : 0, blocks: [], used: 0 });
    }

    // μέρες με χρόνο πριν από μια ημερομηνία (η προηγούμενη της εξέτασης μένει για επανάληψη)
    const reviewDay = co => {
      if (co.kind === 'pace') return null;
      const cand = days.filter(x => x.date < co.deadline && x.cap > 0);
      return cand.length ? cand[cand.length - 1].date : null;
    };
    courses.forEach(co => { co.reviewOn = reviewDay(co); co.debt = 0; });
    // οι μέρες επανάληψης ανήκουν σε ένα μάθημα, άρα δεν μετράνε ως διαθέσιμες για τα άλλα
    const revDays = new Set(courses.map(co => co.reviewOn).filter(Boolean));
    const capDays = (from, until) => days.filter(x => x.date >= from && x.date < until && x.cap > 0 && !revDays.has(x.date)).length;

    for (const day of days) {
      if (!day.cap) continue;
      const wants = [];
      // επανάληψη πριν από εξέταση: όλη η μέρα σε αυτό το μάθημα (ή μοιρασμένη, αν είναι δύο)
      const rev = courses.filter(co => co.reviewOn === day.date);
      if (rev.length) {
        rev.forEach(co => wants.push({ cid: co.cid, min: day.cap / rev.length, review: true }));
      } else {
        const act = courses.filter(co => co.deadline > day.date && qMinutes(co.q) >= 5);
        let budget = 0, mustMin = 0;
        act.forEach(co => {
          const until = co.reviewOn || co.deadline;
          const left = Math.max(1, capDays(day.date, until));
          // στοχεύει να τελειώσει μία μέρα νωρίτερα, ώστε η τελευταία να μένει για ό,τι ξέφυγε
          co.rate = qMinutes(co.q) / (left > 2 ? left - 1 : left);
          co.debt += co.rate;
          co.must = left === 1;   // τελευταία ευκαιρία πριν από την εξέταση/τον στόχο: μπαίνει ό,τι έμεινε
          if (co.must) mustMin += qMinutes(co.q);
          budget += co.rate;
        });
        budget = Math.min(day.cap, Math.max(mustMin, Math.ceil(budget * 1.1 / 15) * 15));
        if (budget > 0 && budget < MIN_SHARE) budget = Math.min(day.cap, MIN_SHARE);
        // ως 2 μαθήματα τη μέρα (3 αν περισσεύει χρόνος), όσα «χρωστάνε» περισσότερο· όσα είναι στην τελευταία τους ευκαιρία, πάντα
        const k = budget >= 240 ? 3 : 2;
        const musts = act.filter(co => co.must).sort((a, b) => a.deadline.localeCompare(b.deadline));
        const others = act.filter(co => !co.must && co.debt > 0)
          .sort((a, b) => b.debt - a.debt || a.deadline.localeCompare(b.deadline));
        const pick = musts.concat(others.slice(0, Math.max(0, k - musts.length)));
        // μερίδιο ανάλογο με το «χρέος», τουλάχιστον 45'· όποιο μάθημα θα έπαιρνε κάτω από 30', δεν μπαίνει σήμερα
        let sumDebt = pick.reduce((a, co) => a + co.debt, 0) || 1;
        while (pick.length > 1 && !pick[pick.length - 1].must && budget * pick[pick.length - 1].debt / sumDebt < 30) {
          pick.pop(); sumDebt = pick.reduce((a, co) => a + co.debt, 0) || 1;
        }
        let left = budget;
        pick.forEach((co, i) => {
          let m = co.must ? qMinutes(co.q) : (i === pick.length - 1 ? left : Math.round(budget * co.debt / sumDebt / 15) * 15);
          m = Math.min(Math.max(m, Math.min(MIN_SHARE, qMinutes(co.q))), qMinutes(co.q), left);
          if (m >= 15 || (co.must && m >= 5)) { m = Math.max(m, 15); wants.push({ cid: co.cid, min: m }); left -= m; }
        });
      }
      const { blocks, got } = place(day.win, wants, c);
      // ό,τι χώρεσε, το «τρώμε» από την ουρά του μαθήματος
      const content = {};
      for (const w of wants) {
        const co = courses.find(x => x.cid === w.cid), m = got[w.cid] || 0;
        if (!m) continue;
        if (w.review) { content[w.cid] = reviewItems(co, prog, idx, m); co.review += m; }
        else { const t = take(co.q, m); content[w.cid] = t.items; co.planned += t.used; co.debt -= t.used; }
      }
      // μοίρασε τα περιεχόμενα στα μπλοκ με τη σειρά
      const cursor = {};
      day.blocks = blocks.map(b => {
        const co = courses.find(x => x.cid === b.cid);
        const all = content[b.cid] || [];
        let pos = cursor[b.cid] || 0, need = b.end - b.start;
        const items = [];
        while (need > 0.5 && pos < all.length) {
          const it = all[pos], t = Math.min(it.min - (it._used || 0), need);
          items.push(Object.assign({}, it, { min: t }));
          it._used = (it._used || 0) + t; need -= t;
          if (it._used >= it.min - 0.5) pos++;
        }
        cursor[b.cid] = pos;
        return { start: hm(b.start), end: hm(b.end), cid: b.cid, title: co.title,
          review: wants.some(w => w.cid === b.cid && w.review), items: groupItems(items) };
      });
      day.used = blocks.reduce((a, b) => a + b.end - b.start, 0);
    }

    // σύνοψη και προειδοποιήσεις
    const fmtD = s => { const d = fromIso(s); return `${d.getDate()}/${d.getMonth() + 1}`; };
    for (const co of courses) {
      co.short = Math.max(0, Math.round(qMinutes(co.q)));
      if (co.short >= 30) {
        const h = Math.round(co.short / 30) / 2;
        warnings.push(`${co.title}: δεν χωράνε ~${String(h).replace('.', ',')} ώρες ως τις ${fmtD(co.deadline)}. Ανέβασε τις ώρες ή βγάλε κάποιο ρεπό.`);
      }
      delete co.q; delete co.debt; delete co.rate; delete co.must;
    }
    if (!hasPlanner) warnings.push('Δεν βρήκα βάρδιες ή ωρολόγιο στο Πρόγραμμα, οπότε το πλάνο θεωρεί ελεύθερη όλη τη μέρα.');
    else if (S && Array.isArray(S.shifts) && S.shifts.length) {
      const months = new Set(S.shifts.filter(s => !S.me || norm(s.who) === norm(S.me)).map(s => `${s.year}-${pad(s.month + 1)}`));
      const need = new Set(days.filter(x => x.date <= end).map(x => x.date.slice(0, 7)));
      const miss = [...need].filter(m => !months.has(m));
      const MN = ['Ιανουάριο', 'Φεβρουάριο', 'Μάρτιο', 'Απρίλιο', 'Μάιο', 'Ιούνιο', 'Ιούλιο', 'Αύγουστο', 'Σεπτέμβριο', 'Οκτώβριο', 'Νοέμβριο', 'Δεκέμβριο'];
      if (miss.length && months.size)
        warnings.push(`Δεν έχεις περάσει βάρδιες για ${miss.map(m => MN[+m.slice(5) - 1]).join(', ')}: εκείνες τις μέρες το πλάνο τις θεωρεί ελεύθερες.`);
    }
    const kinds = new Set(courses.filter(x => x.content).map(x => x.kind));
    const mode = kinds.has('exam') || kinds.has('manual') ? (kinds.has('pace') ? 'mixed' : 'exam') : 'pace';
    return { today, mode, pace, paceSrc, days, courses, warnings, cfg: c };
  }

  /* Επανάληψη την παραμονή: τα Boss των διαλέξεων με το χαμηλότερο σκορ πρώτα, μετά οι αδύναμες ενότητες. */
  function reviewItems(co, prog, idx, m) {
    const course = idx.courses.find(x => x.id === co.cid);
    const items = [];
    if (!course) {
      for (let left = m, i = 1; left > 0; left -= 30, i++) items.push({ kind: 'own', title: co.title, idx: i, min: Math.min(30, left) });
      return items;
    }
    const L = (prog && prog.L) || {};
    const lecs = course.lecs.filter(l => l.ready).map(l => ({ l, sc: (L[l.id] || {}).final }))
      .sort((a, b) => (a.sc == null ? -1 : a.sc) - (b.sc == null ? -1 : b.sc));
    let left = m;
    for (const { l, sc } of lecs) {
      if (left < 5) break;
      const t = Math.min(left, lectureMinutes(l) / l.nt);
      items.push({ kind: 'review', lec: l.id, n: l.n, title: l.title, tid: 'final', idx: l.nt, score: sc, min: t });
      left -= t;
    }
    // ό,τι περισσεύει: οι αδύναμες ενότητες, από τη χειρότερη
    const weak = buildQueue(course, prog).weak;
    for (const u of weak) {
      if (left < 5) break;
      const t = Math.min(left, u.left * 2);
      items.push(Object.assign({}, u, { kind: 'review', min: t }));
      left -= t;
    }
    if (left >= 5) items.push({ kind: 'free', lec: null, title: 'Ελεύθερη επανάληψη στα σημεία που δυσκολεύεσαι', min: left });
    return items;
  }

  /* Ενώνει συνεχόμενα κομμάτια της ίδιας διάλεξης σε μία γραμμή («Διάλεξη 3 · ενότητες 4–6, Boss»). */
  function groupItems(items) {
    const out = [];
    for (const it of items) {
      const last = out[out.length - 1];
      if (last && last.lec && last.lec === it.lec && last.kind === it.kind) { last.parts.push(it); last.min += it.min; continue; }
      out.push({ kind: it.kind, lec: it.lec || null, n: it.n || null, title: it.title, min: it.min, parts: [it] });
    }
    return out.map(g => ({ kind: g.kind, lec: g.lec, n: g.n, title: g.title, min: Math.round(g.min),
      topics: g.parts.map(p => p.tid).filter(Boolean), part: g.parts.some(p => p.part), scores: g.parts.map(p => p.score).filter(s => s != null) }));
  }


  const api = { compute, settings, mapCourses, buildQueue, windowsFor, lectureMinutes, DEFAULTS, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MallouPlan = api;
})(typeof window !== 'undefined' ? window : this);
