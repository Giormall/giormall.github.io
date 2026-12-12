/* «← Mallou»: όταν το MallouGames ή το Σήματα Β ανοίγουν μέσα από το Mallou, δεν υπάρχει κουμπί «πίσω»
   (στο εικονίδιο της οθόνης Αφετηρίας δεν φαίνεται ο browser). Αυτό το κουμπί εμφανίζεται μόνο τότε. */
(function () {
  var pos = (document.currentScript && document.currentScript.getAttribute('data-pos')) || 'bottom';
  try { if (window.self !== window.top) return; if (sessionStorage.getItem('mallou.hub') !== '1') return; } catch (e) { return; }
  var v = pos === 'top' ? 'top:calc(12px + env(safe-area-inset-top,0px))' : 'bottom:calc(14px + env(safe-area-inset-bottom,0px))';
  var css = '.mallou-back{position:fixed;z-index:9999;right:calc(12px + env(safe-area-inset-right,0px));' + v + ';'
    + 'font:600 14px/1 -apple-system,system-ui,sans-serif;color:#EDEDEF;background:rgba(9,9,11,.92);border:1px solid #3a3a42;padding:11px 13px;text-decoration:none;'
    + 'box-shadow:0 4px 18px rgba(0,0,0,.35)}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var a = document.createElement('a'); a.href = '/app/'; a.className = 'mallou-back'; a.textContent = '← Mallou';
  a.setAttribute('aria-label', 'Πίσω στο Mallou');
  (document.body ? Promise.resolve() : new Promise(function (r) { addEventListener('DOMContentLoaded', r); }))
    .then(function () { document.body.appendChild(a); });
})();
