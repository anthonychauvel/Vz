// Le tracé découpé en morceaux : à pied, en voiture, en train, en avion, en bateau. Les mêmes règles et le même rangement que Vezoria
// (« @début-fin » = mode choisi à la main), pour que le choix fait ici se voie là-bas, et l’inverse.
import { metres, trace } from './trajets.js?v=11';
export const MOD = { foot: ['🚶', 'À pied'], car: ['🚗', 'Voiture ou bus'], rail: ['🚆', 'Train'], plane: ['✈️', 'Avion'], boat: ['⛴️', 'Bateau'] };
const DEPUIS = { avion: 'plane', train: 'rail', bus: 'car', voiture: 'car', taxi: 'car', bateau: 'boat', pied: 'foot' }, TROU = 2500, H = 3600e3;
export const long = P => P.reduce((s, p, i) => i ? s + metres(P[i - 1], p) : 0, 0);
// les trajets prévus avec une heure : ils disent comment on a roulé à ce moment-là
export function prevus(T) { const O = [], h = (d, x) => { const m = /^(\d{1,2})\s*[:h]\s*(\d{2})/.exec(x || ''); return m ? new Date(`${d}T${m[1].padStart(2, '0')}:${m[2]}:00`).getTime() : 0; };
  for (const t of T || []) { const a = t.date && h(t.date, t.h), m = DEPUIS[t.mode]; if (!a || !m) continue; let b = t.ha ? h(t.date, t.ha) : a + 3 * H; if (b < a) b += 24 * H; O.push([a - 45 * 6e4, b + 45 * 6e4, m]); } return O; }
const fen = k => k.slice(1).split('-').map(Number), couvre = (a, b, t0, t1) => { const o = Math.min(b, t1) - Math.max(a, t0); return o > 0 && o >= .5 * Math.min(b - a, t1 - t0); };
const choisi = (M, t0, t1) => { if (t0 && t1) for (const k in M) if (k[0] === '@') { const [a, b] = fen(k); if (couvre(a, b, t0, t1)) return M[k]; } return ''; };
// un trou de plus de 2,5 km : si un compagnon a fait la même route au même moment, on reprend la sienne
export function emprunte(a, b, autres) { const t0 = a[2], t1 = b[2]; if (!t0 || !(t1 > t0)) return null;
  for (const x of autres) { const S = x.L.filter(p => p[2] >= t0 - 20 * 6e4 && p[2] <= t1 + 20 * 6e4); if (S.length < 3) continue; let i = 0, j = S.length - 1, m = 1e9; S.forEach((p, k) => { const d = metres(p, a); if (d < m) { m = d; i = k; } }); let n = 1e9; S.forEach((p, k) => { if (k <= i) return; const d = metres(p, b); if (d < n) { n = d; j = k; } });
    if (j - i < 2 || m > 3000 || n > 3000) continue; return { i: x.i, P: S.slice(i, j + 1).map(p => [p[0], p[1], Math.min(Math.max(p[2], t0), t1)]) }; } return null; }
// L : les points d’une personne [lng, lat, heure]. Rend les morceaux { m, P, t0, t1, trou, de (repris sur qui), force, km }
export function morceaux(L, autres, M, W) { const G = []; let c = null; const coup = []; for (const k in M) if (k[0] === '@') coup.push(...fen(k));
  const ajoute = (a, b, o) => { if (!c || c.trou || o.trou || c.de !== o.de || o.neuf) G.push(c = { P: [a], trou: o.trou || 0, de: o.de }); c.P.push(b); };
  for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = metres(a, b), nuit = b[2] - a[2] > 3 * H, coupe = coup.some(t => a[2] < t && b[2] >= t);
    if (d <= TROU) { if (nuit && d < 300) { c = null; continue; } ajoute(a, b, { neuf: coupe || nuit }); continue; }
    const e = emprunte(a, b, autres); if (e) { const Q = [a, ...e.P, b]; for (let k = 1; k < Q.length; k++) { const g = metres(Q[k - 1], Q[k]) > TROU; ajoute(Q[k - 1], Q[k], { de: e.i, trou: g ? 1 : 0 }); } c = null; } else { ajoute(a, b, { trou: 1 }); c = null; } }
  // dans un morceau plein : marche et véhicule se séparent à la vitesse, lissée sur quatre minutes
  const O = []; for (const g of G) { if (g.trou || g.P.length < 4 || !g.P[0][2]) { O.push(g); continue; } const P = g.P, vite = P.map((p, i) => { let a = i, b = i; while (a > 0 && p[2] - P[a][2] < 12e4) a--; while (b < P.length - 1 && P[b][2] - p[2] < 12e4) b++; const h = (P[b][2] - P[a][2]) / H; return h > 0 && long(P.slice(a, b + 1)) / 1000 / h > 13 ? 1 : 0; }), R = []; let s = 0; for (let i = 1; i <= P.length; i++) if (i === P.length || vite[i] !== vite[s]) { R.push({ a: s, b: Math.min(i, P.length - 1), v: vite[s] }); s = i; }
    // un feu rouge ou un saut de GPS ne coupe pas le trajet
    for (let k = 0; k < R.length && R.length > 1;) { const r = R[k], T = P[r.b][2] - P[r.a][2], m = long(P.slice(r.a, r.b + 1)); if (r.v ? m < 700 : T < 5 * 6e4) { if (k) { R[k - 1].b = r.b; R.splice(k, 1); } else { R[1].a = r.a; R.splice(0, 1); } if (k < R.length && k && R[k - 1].v === R[k].v) { R[k - 1].b = R[k].b; R.splice(k, 1); } k = Math.max(0, k - 1); } else k++; }
    for (const r of R) O.push({ P: P.slice(r.a, r.b + 1), trou: 0, de: g.de, v: r.v }); }
  for (const g of O) { const P = g.P, a = P[0], b = P[P.length - 1]; g.t0 = a[2] || 0; g.t1 = b[2] || 0; g.m_ = long(P); const h = (g.t1 - g.t0) / H, k = g.m_ / 1000, w = g.t0 && W.find(w => g.t0 < w[1] && g.t1 > w[0] && couvre(w[0], w[1], g.t0, g.t1)); g.force = choisi(M, g.t0, g.t1); g.m = g.force || (w && (g.trou || g.v || w[2] === 'foot') ? w[2] : '') || (g.trou ? k > 500 || (k > 100 && h > 0 && k / h > 250) ? 'plane' : 'car' : g.v ? 'car' : 'foot'); }
  // deux morceaux de suite faits pareil (un train qui perd le réseau) : un seul trajet, une seule icône
  const F = []; for (const g of O) { const d = F[F.length - 1]; if (d && d.m === g.m && g.m !== 'foot' && g.t0 - d.t1 < 20 * 6e4) { d.S.push(g); d.t1 = g.t1; d.m_ += g.m_; d.force = d.force || g.force; } else F.push({ m: g.m, S: [g], t0: g.t0, t1: g.t1, m_: g.m_, force: g.force }); } return F; }
// le choix à la main : « de telle heure à telle heure, c’était en train ». Vide = automatique.
export function choisit(M, t0, t1, m) { const O = { ...M }; for (const k in O) { if (k[0] === '@') { const [a, b] = fen(k); if (Math.min(b, t1) > Math.max(a, t0)) delete O[k]; } else if (/^[LR]-?\d/.test(k)) { const t = +k.split(',').pop(); if (t >= t0 && t <= t1) delete O[k]; } } if (m) O[`@${t0}-${t1}`] = m; return O; }
// un trou recalé sur la route, les rails ou la mer ; l’avion fait son arc
const VU = new Map(); let libre = Promise.resolve(); export const cleT = (a, b, m) => m + a[0].toFixed(3) + a[1].toFixed(3) + '>' + b[0].toFixed(3) + b[1].toFixed(3); export const recale = k => VU.get(k);
export function demande(a, b, m, fini) { const k = cleT(a, b, m); if (VU.has(k) || m === 'plane' || m === 'foot' || metres(a, b) > 1200e3) return; VU.set(k, null); const p = [a.slice(0, 2), b.slice(0, 2)];
  libre = libre.then(async () => { try { const r = await trace(m === 'rail' ? { v: 'train', rail: 1, p } : { v: m === 'boat' ? 'bateau' : 'voiture', p }); if (!r.simple && r.L.length > 2) { const s = Math.max(1, Math.ceil(r.L.length / 1200)); VU.set(k, r.L.filter((_, i) => i % s === 0 || i === r.L.length - 1)); fini(); } } catch (e) {} await new Promise(r => setTimeout(r, 350)); }); }
