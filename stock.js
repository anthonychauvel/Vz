/* Où le labo range ses petites choses. Seul dans sa page : localStorage. Ouvert depuis Vezoria : une base à part,
   pour ne jamais prendre la place du carnet. PONT = le lien avec Vezoria (absent dans le labo tout seul). */
(function () {
  var P = null; try { if (window.parent !== window && window.parent.VZ_LABO) P = window.parent.VZ_LABO; } catch (e) {}
  window.PONT = P; window.LS = window.localStorage; window.PRET = Promise.resolve(); if (!P) return;
  var M = new Map(), sale = new Map(), t = 0, db = null;
  var ouvre = new Promise(function (ok) { var fin = function (d) { ok(d); }; try { var q = indexedDB.open('vz-labo', 1); q.onupgradeneeded = function () { q.result.createObjectStore('k'); }; q.onsuccess = function () { fin(q.result); }; q.onerror = q.onblocked = function () { fin(null); }; setTimeout(function () { fin(null); }, 4000); } catch (e) { fin(null); } });
  var ecrit = function () { t = 0; if (!db || !sale.size) return; try { var x = db.transaction('k', 'readwrite'), s = x.objectStore('k'); sale.forEach(function (v, k) { v === null ? s.delete(k) : s.put(v, k); }); sale.clear(); } catch (e) {} }, note = function (k, v) { sale.set(k, v); if (!t) t = setTimeout(ecrit, 250); };
  window.LS = { getItem: function (k) { return M.has(k) ? M.get(k) : null; }, setItem: function (k, v) { v = String(v); if (M.get(k) === v) return; M.set(k, v); note(k, v); }, removeItem: function (k) { if (M.delete(k)) note(k, null); } };
  addEventListener('pagehide', ecrit); window.LS.vide = ecrit;
  window.PRET = ouvre.then(function (d) { db = d; if (!d) return; return new Promise(function (ok) { try { var s = d.transaction('k').objectStore('k'), a = s.getAllKeys(), b = s.getAll(); b.onsuccess = function () { a.result.forEach(function (k, i) { if (!M.has(k)) M.set(k, b.result[i]); }); ok(); }; b.onerror = function () { ok(); }; } catch (e) { ok(); } }); });
})();
