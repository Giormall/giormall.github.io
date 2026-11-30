// Κοινό κομμάτι για τα παιχνίδια με πολλά κινητά: σύνδεση, κρυπτογράφηση, κωδικός δωματίου, QR
window.Net = (() => {
'use strict';
/* ---------- Σύνδεση: δημόσιος μεσίτης μηνυμάτων (MQTT πάνω από WebSocket), με κρυπτογράφηση από άκρη σε άκρη ----------
   Ο μεσίτης απλώς μεταφέρει. Το κλειδί είναι μέσα στον σύνδεσμο του δωματίου και δεν φεύγει ποτέ προς τον μεσίτη,
   άρα ούτε εκείνος ούτε κάποιος τρίτος μπορεί να διαβάσει ονόματα, προτάσεις ή ζωγραφιές. */
// Δοκιμασμένοι από πραγματικό περιηγητή (30/11/2026): σύνδεση και μήνυμα 70KB. Ο τρίτος γνωστός δημόσιος μεσίτης (HiveMQ) δεν πέρασε το μεγάλο μήνυμα, γι' αυτό λείπει.
const BROKERS = Array.isArray(window.TEL_BROKERS) ? window.TEL_BROKERS : ['wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const te = new TextEncoder(), td = new TextDecoder();
function mqtt(url, onUp, onDown) {
  let ws = null, buf = new Uint8Array(0), up = false, dead = false, ping = 0, retry = 0, pid = 1, first = true;
  const subs = new Map();
  const str = s => { const b = te.encode(s), o = new Uint8Array(b.length + 2); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
  const pkt = (type, parts) => {
    let n = parts.reduce((a, p) => a + p.length, 0); const len = []; let x = n;
    do { let d = x % 128; x = Math.floor(x / 128); if (x > 0) d |= 128; len.push(d); } while (x > 0);
    const o = new Uint8Array(1 + len.length + n); o[0] = type; o.set(len, 1); let at = 1 + len.length; parts.forEach(p => { o.set(p, at); at += p.length; }); return o;
  };
  const send = b => { try { if (ws && ws.readyState === 1) { ws.send(b); return true; } } catch (e) {} return false; };
  const match = (f, t) => { const a = f.split('/'), b = t.split('/'); return a.length === b.length && a.every((s, i) => s === '+' || s === b[i]); };
  function handle(p, hl) {
    const type = p[0] >> 4;
    if (type === 2) {
      if (p[hl + 1] !== 0) { try { ws.close(); } catch (e) {} return; }
      up = true; subs.forEach((_, f) => send(pkt(0x82, [Uint8Array.of(pid >> 8, pid++ & 255), str(f), Uint8Array.of(0)])));
      clearInterval(ping); ping = setInterval(() => send(Uint8Array.of(0xC0, 0)), 20000); onUp(first); first = false;
    } else if (type === 3) {
      const tl = (p[hl] << 8) | p[hl + 1], topic = td.decode(p.subarray(hl + 2, hl + 2 + tl)), at = hl + 2 + tl + (((p[0] >> 1) & 3) ? 2 : 0), body = p.slice(at);
      subs.forEach((cb, f) => { if (match(f, topic)) { try { cb(topic, body); } catch (e) {} } });
    }
  }
  function open() {
    if (dead) return;
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { retry = setTimeout(open, 2500); return; }
    ws.binaryType = 'arraybuffer'; buf = new Uint8Array(0);
    ws.onopen = () => send(pkt(0x10, [str('MQTT'), Uint8Array.of(4, 2, 0, 45), str('mg' + Math.random().toString(36).slice(2, 12))]));
    ws.onmessage = e => {
      const inb = new Uint8Array(e.data), nb = new Uint8Array(buf.length + inb.length); nb.set(buf); nb.set(inb, buf.length); buf = nb;
      for (;;) {
        if (buf.length < 2) break;
        let rem = 0, mul = 1, i = 1, okLen = false;
        for (; i < buf.length && i < 5; i++) { rem += (buf[i] & 127) * mul; mul *= 128; if (!(buf[i] & 128)) { okLen = true; i++; break; } }
        if (!okLen || buf.length < i + rem) break;
        handle(buf.subarray(0, i + rem), i); buf = buf.slice(i + rem);
      }
    };
    ws.onclose = () => { const was = up; up = false; clearInterval(ping); if (was) onDown(); if (!dead) retry = setTimeout(open, 1800); };
    ws.onerror = () => {};
  }
  open();
  return {
    up: () => up,
    sub(f, cb) { subs.set(f, cb); if (up) send(pkt(0x82, [Uint8Array.of(pid >> 8, pid++ & 255), str(f), Uint8Array.of(0)])); },
    pub(topic, body, retain) { return up && send(pkt(0x30 | (retain ? 1 : 0), [str(topic), body])); },
    close() { dead = true; clearTimeout(retry); clearInterval(ping); try { ws.close(); } catch (e) {} },
  };
}
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), unhex = h => Uint8Array.from(h.match(/../g).map(x => parseInt(x, 16)));
async function makeBox(keyHex) {                     // κρυπτογράφηση AES-GCM με το κλειδί του δωματίου, και όνομα καναλιού που δεν το προδίδει
  const raw = unhex(keyHex), key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const room = 'mg/' + hex(new Uint8Array(await crypto.subtle.digest('SHA-256', raw))).slice(0, 20);
  return {
    room,
    async seal(obj) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)))), o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12); return o; },
    async open(b) { try { if (b.length < 13) return null; return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))); } catch (e) { return null; } },
  };
}


// Κωδικός δωματίου: έξι ψηφία, για να λέγεται φωναχτά και να γράφεται εύκολα. Από τον κωδικό βγαίνουν ο μεσίτης και το κλειδί.
const codeOk = c => typeof c === 'string' && /^[0-9]{6}$/.test(c);
const codeBroker = c => [...c].reduce((a, d) => a + +d, 0) % BROKERS.length;
function codeNew(b) { for (;;) { const a = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000, c = String(a).padStart(6, '0'); if (codeBroker(c) === b) return c; } }
const keyOf = async code => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('mallougames/room/' + code))).slice(0, 16));
const rid = n => { const a = crypto.getRandomValues(new Uint8Array(n)); return [...a].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); };
function tryBroker(b, ms) { return new Promise(res => { let done = false; const c = mqtt(BROKERS[b], () => { if (!done) { done = true; c.close(); res(true); } }, () => {}); setTimeout(() => { if (!done) { done = true; c.close(); res(false); } }, ms); }); }
async function findBroker() { for (let i = 0; i < BROKERS.length; i++) if (await tryBroker(i, 6000)) return i; return -1; }
function drawQR(cv, text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), S = 6, Q = 2; cv.width = cv.height = (n + 2 * Q) * S; const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect((c + Q) * S, (r + Q) * S, S, S);
}
const ok = () => !!(window.crypto && crypto.subtle);
return { BROKERS, mqtt, makeBox, codeOk, codeBroker, codeNew, keyOf, rid, findBroker, drawQR, ok, spell: c => c.slice(0, 3) + ' ' + c.slice(3) };
})();
