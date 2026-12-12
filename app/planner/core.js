// Κοινός πυρήνας του Προγράμματος: ημερομηνίες, αργίες και ποια γεγονότα έχει κάθε μέρα.
// Τον φορτώνουν το Πρόγραμμα και η αρχική του Mallou. Περιμένει ένα global `S` (η κατάσταση plan_v1).
const GR_DAYS = ['ΔΕΥΤΕΡΑ','ΤΡΙΤΗ','ΤΕΤΑΡΤΗ','ΠΕΜΠΤΗ','ΠΑΡΑΣΚΕΥΗ','ΣΑΒΒΑΤΟ','ΚΥΡΙΑΚΗ'];

// Greek text normaliser: strips accents + uppercases, so ΆΝΑΣΤΑΣΊΟΥ == ΑΝΑΣΤΑΣΙΟΥ
function norm(s) {
  return (s || '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u03c2/g, '\u03c3')      // final sigma -> sigma
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}
function hhmm(h, m) { return String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0'); }
function toMin(t) { const [h,m] = t.split(':').map(Number); return h*60+m; }

const DAYS = ['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο'];
const DAYS_S = ['Κυρ','Δευ','Τρί','Τετ','Πέμ','Παρ','Σάβ'];
const MON_S = ['Ιαν','Φεβ','Μαρ','Απρ','Μάι','Ιούν','Ιούλ','Αυγ','Σεπ','Οκτ','Νοε','Δεκ'];
const MON_N = ['Ιανουάριος','Φεβρουάριος','Μάρτιος','Απρίλιος','Μάιος','Ιούνιος','Ιούλιος',
  'Αύγουστος','Σεπτέμβριος','Οκτώβριος','Νοέμβριος','Δεκέμβριος'];
const MONTHS = ['Ιανουαρίου','Φεβρουαρίου','Μαρτίου','Απριλίου','Μαΐου','Ιουνίου',
  'Ιουλίου','Αυγούστου','Σεπτεμβρίου','Οκτωβρίου','Νοεμβρίου','Δεκεμβρίου'];
const XLS_DAY = {'ΔΕΥΤΕΡΑ':1,'ΤΡΙΤΗ':2,'ΤΕΤΑΡΤΗ':3,'ΠΕΜΠΤΗ':4,'ΠΑΡΑΣΚΕΥΗ':5,'ΣΑΒΒΑΤΟ':6,'ΚΥΡΙΑΚΗ':0};
const KIND_NAME = {shift:'Δουλειά',exam:'Εξέταση',class:'Σχολή',study:'Διάβασμα',
  out:'Έξοδος',custom:'Δικά μου',off:'Ρεπό',hol:'Αργία'};
const KIND_VAR = {shift:'shift',exam:'exam',class:'uni',study:'study',
  out:'out',custom:'me',off:'off',hol:'uni'};

const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fromIso = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const mins = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
const hm = m => `${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const nice = n => (Math.round(n*10)/10).toString().replace('.',',');

const HOLIDAYS = [
  ['2026-10-28','2026-10-28','28η Οκτωβρίου'],
  ['2026-11-17','2026-11-17','Πολυτεχνείο'],
  ['2026-12-24','2027-01-06','Διακοπές Χριστουγέννων'],
  ['2027-01-30','2027-01-30','Τριών Ιεραρχών'],
  ['2027-03-15','2027-03-15','Καθαρά Δευτέρα'],
  ['2027-03-25','2027-03-25','25η Μαρτίου'],
  ['2027-04-24','2027-05-09','Διακοπές Πάσχα'],
  ['2027-05-01','2027-05-01','Πρωτομαγιά'],
  ['2027-06-21','2027-06-21','Αγίου Πνεύματος'],
  ['2027-06-29','2027-06-29','Απελευθέρωση Σερρών'],
];
const fmtRange = (a, b) => {
  const f = x => { const d = fromIso(x); return `${d.getDate()}/${d.getMonth()+1}`; };
  return a === b ? f(a) : `${f(a)}–${f(b)}`;
};
function holidayOn(dateIso) {
  const h = HOLIDAYS.find(([a, b]) => dateIso >= a && dateIso <= b);
  if (h) return h[2];
  const own = (S.extraOff || []).find(x => x.date === dateIso);
  return own ? (own.name || 'Χωρίς μαθήματα') : null;
}

const shiftId = s => `${s.year}-${s.month}-${s.day}-${s.type}-${s.start || 'all'}`;


/* ============ event generation ============ */
function eventsFor(dateIso) {
  const d = fromIso(dateIso), wd = d.getDay();
  const out = [];

  for (const s of S.shifts) {
    if (S.me && norm(s.who) !== norm(S.me)) continue;
    const own = `${s.year}-${String(s.month+1).padStart(2,'0')}-${String(s.day).padStart(2,'0')}`;
    const id = shiftId(s);
    const ed = S.shiftEdits[id];
    if (ed === 'del') continue;
    if (s.type === 'vacation') {
      if (own === dateIso) out.push({kind:'off', title:'Ρεπό / άδεια', allDay:true,
        start:'00:00', end:'23:59', id, editable:'shift'});
      continue;
    }
    const st = ed ? ed.start : s.start, en = ed ? ed.end : s.end;
    const role = (ed && ed.role !== undefined ? ed.role : s.role) || '';
    const meta = role + (ed ? ' · αλλαγμένη' : '');
    const night = toMin(en) <= toMin(st);
    if (!night) {
      if (own === dateIso) out.push({kind:'shift', title:'Βάρδια στο κέντρο', meta,
        start:st, end:en, id, editable:'shift'});
    } else {
      if (own === dateIso) out.push({kind:'shift', title:'Νυχτερινή βάρδια', meta,
        start:st, end:'24:00', id, editable:'shift'});
      if (iso(addDays(fromIso(own),1)) === dateIso) out.push({kind:'shift', title:'Νυχτερινή, τέλος',
        meta:role, start:'00:00', end:en, id, editable:'shift'});
    }
  }

  for (const e of S.exams) {
    if (e.date !== dateIso || !S.myCourses.includes(e.title)) continue;
    out.push({kind:'exam', title:e.title, meta:e.room, start:e.start, end:e.end});
  }

  const term = (S.terms || {})[S.semester];
  const inTerm = S.timetable && S.semester && term && term.start && term.end
      && dateIso >= term.start && dateIso <= term.end;
  const hol = inTerm ? holidayOn(dateIso) : null;
  if (hol && wd !== 0 && wd !== 6)
    out.push({kind:'hol', title:'Αργία · ' + hol, allDay:true, start:'00:00', end:'23:59'});
  if (inTerm && !hol) {
    for (const c of (S.timetable[S.semester] || [])) {
      if (XLS_DAY[c.day] !== wd || !S.myCourses.includes(c.course)) continue;
      if (c.kind === 'lab') {
        if (term.labStart && dateIso < term.labStart) continue;
        const g = S.labGroups[c.course];
        if (!g || !c.groups.includes(g)) continue;
      }
      const r = S.rooms[norm(c.room || '')];
      out.push({kind:'class',
        title:c.course + (c.kind === 'lab'
          ? ` · εργαστήριο ${[...c.groups].sort((x,y)=>(parseInt(x.slice(1),10)||0)-(parseInt(y.slice(1),10)||0)).join('/')}`
          : ''),
        meta:(r ? `${r.code}, ${r.floor}` : (c.room||'')) + (c.teachers.length ? ' · ' + c.teachers.join(', ') : ''),
        start:c.start, end:c.end});
    }
  }

  for (const c of S.custom) {
    let hit = c.date === dateIso;
    if (!hit && c.repeat === 'weekly' && dateIso >= c.date && (!c.until || dateIso <= c.until))
      hit = fromIso(c.date).getDay() === wd;
    if (hit) {
      const bits = [c.topic, c.course, c.place,
          c.who && (c.kind === 'shift' ? 'για ' + c.who : 'με ' + c.who), c.note]
        .filter(Boolean)
        .filter(x => !(c.title || '').includes(x.replace(/^(για|με) /, '')));
      out.push({kind:c.kind||'custom', title:c.title, meta:bits.join(' · '),
        start:c.start, end:c.end, id:c.id, editable:'custom'});
    }
  }

  return out.sort((a,b) => mins(a.start) - mins(b.start) || mins(a.end) - mins(b.end));
}

function busySpans(evs) {
  return evs.filter(e => !e.allDay)
    .map(e => [mins(e.start), e.end === '24:00' ? 1440 : mins(e.end)])
    .sort((a,b) => a[0]-b[0]);
}
function mergeSpans(spans) {
  const m = [];
  for (const s of spans) {
    const last = m[m.length-1];
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
    else m.push([...s]);
  }
  return m;
}
function freeWindows(evs) {
  const merged = mergeSpans(busySpans(evs));
  const from = mins(S.dayStart), to = mins(S.dayEnd), gaps = [];
  let p = from;
  for (const [a,b] of merged) { if (a > p) gaps.push([p, Math.min(a,to)]); p = Math.max(p,b); }
  if (p < to) gaps.push([p,to]);
  return gaps.filter(g => g[1]-g[0] >= 60).map(g => ({from:hm(g[0]), to:hm(g[1]), h:(g[1]-g[0])/60}));
}
function overlaps(dateIso, start, end, ignoreId) {
  const a1 = mins(start), a2 = end === '24:00' ? 1440 : mins(end);
  if (a2 <= a1) return [];
  return eventsFor(dateIso).filter(e => {
    if (e.allDay) return false;
    if (ignoreId != null && String(e.id) === String(ignoreId)) return false;
    const b1 = mins(e.start), b2 = e.end === '24:00' ? 1440 : mins(e.end);
    return a1 < b2 && b1 < a2;
  });
}
function clashText(list) {
  return list.map(e => `${e.title} (${e.start}–${e.end})`).join(', ');
}

function nextExam() {
  const t = iso(new Date());
  return S.exams.filter(e => S.myCourses.includes(e.title) && e.date >= t)
    .sort((a,b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))[0];
}

