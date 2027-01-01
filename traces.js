// Le tracé découpé en morceaux : à pied, en voiture, en train, en avion, en bateau. Les mêmes règles et le même rangement que Vezoria
// (« @début-fin » = mode choisi à la main), pour que le choix fait ici se voie là-bas, et l’inverse.
import { metres, trace } from './trajets.js?v=15';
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
// le tracé suit les vraies voies : un train va sur les rails d’un bout à l’autre du trajet, une voiture sur la route. Jamais tout droit à travers un lac.
// Chaque trajet trouvé est gardé sur le téléphone. suit() rend la ligne, null si on la cherche encore, 0 si elle est introuvable.
const KV = 'labo-voies-1', lireV = () => { try { return JSON.parse(LS.getItem(KV)) || []; } catch (e) { return []; } }; let VOIES = null; const ESSAIS = new Map();
const json = async (u, ms) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }, xy = p => [+(+p[0]).toFixed(5), +(+p[1]).toFixed(5)];
const rails = async V => (await json('https://brouter.de/brouter?lonlats=' + V.map(p => xy(p).join(',')).join('|') + '&profile=rail&alternativeidx=0&format=geojson', 25000)).features[0].geometry.coordinates.map(xy);
const gare = async p => { const g = (await json(`https://photon.komoot.io/reverse?lat=${xy(p)[1]}&lon=${xy(p)[0]}&radius=5&limit=1&osm_tag=railway:station`, 9000)).features[0].geometry.coordinates; return xy(g); };
// une dizaine de points de passage, espacés : assez pour prendre la bonne ligne, pas assez pour la faire zigzaguer
const jalons = P => { const n = Math.min(10, Math.max(2, Math.round(long(P) / 9000) + 1)), pas = long(P) / (n - 1), O = [P[0]]; let d = 0; for (let i = 1; i < P.length - 1; i++) { d += metres(P[i - 1], P[i]); if (d >= pas && O.length < n - 1) { O.push(P[i]); d = 0; } } return [...O, P[P.length - 1]]; };
const allege = L => { const s = Math.max(1, Math.ceil(L.length / 900)); return L.filter((_, i) => i % s === 0 || i === L.length - 1); };
async function voie(P, m) { const a = P[0], b = P[P.length - 1], brut = long(P), bon = (L, r) => L && L.length > 2 && long(L) < brut * 1.4 + 3000 && metres(L[0], a) < r && metres(L[L.length - 1], b) < r ? L : null, bouts = L => [...(metres(a, L[0]) < 400 ? [xy(a)] : []), ...L, ...(metres(b, L[L.length - 1]) < 400 ? [xy(b)] : [])];
  if (m === 'rail') { const V = jalons(P); for (const essai of [async () => bon(await rails(V), 2500), async () => V.length > 2 ? bon(await rails([a, b]), 2500) : null, async () => bon(await rails(await Promise.all([gare(a), gare(b)])), 9000)]) { const L = await essai().catch(() => null); if (L) return allege(bouts(L)); } return null; }
  const r = await trace({ v: m === 'boat' ? 'bateau' : 'voiture', p: [xy(a), xy(b)] }); return !r.simple && r.L.length > 2 ? allege(r.L) : null; }
// deux compagnons dans le même train : le même trajet sert aux deux
const pareil = (x, P, m, d) => x.m === m && metres(x.a, P[0]) < 1500 && metres(x.b, P[P.length - 1]) < 1500 && Math.abs(x.d - d) < d * .2 + 500;
// les rails un par un (le service public refuse les demandes groupées) ; les routes à part, pour ne pas attendre derrière eux
const FILES = { rail: { L: [], n: 0, max: 1 }, route: { L: [], n: 0, max: 2 } };
function avance(x) { const F = FILES[x.m === 'rail' ? 'rail' : 'route']; F.L.push(x); tourne(F); }
function tourne(F) { while (F.n < F.max && F.L.length) { const x = F.L.shift(); F.n++; voie(x.P, x.m).catch(() => null).then(L => { x.fini_ = 1; if (L) { VOIES.push({ m: x.m, a: x.a, b: x.b, d: x.d, L }); if (VOIES.length > 150) VOIES.splice(0, VOIES.length - 150); try { LS.setItem(KV, JSON.stringify(VOIES)); } catch (e) {} ESSAIS.delete(x.k); } else { x.n++; x.t = Date.now(); } x.fini(); }).finally(() => { F.n--; setTimeout(() => tourne(F), 250); }); } }
// les rails déjà trouvés par la carte de Vezoria sont gardés sur ce téléphone : on les reprend tels quels, sans rien redemander
const km_ = (la, lo, p) => metres([lo, la], p) < 200; let PRO = null, proT = 0;
function gardes() { if (PRO && Date.now() - proT < 20000) return PRO; proT = Date.now(); PRO = { g: [], r: [] }; try { const M = JSON.parse(window.localStorage.getItem('vz_mm') || '{}'); for (const k in M) { const L = M[k]; if (!L || L.length < 2) continue; if (k.startsWith('rg:')) { const c = k.slice(3).split(',').map(Number); if (c.length === 4) PRO.g.push({ c, L }); } else if (k.startsWith('r:')) { const q = k.slice(2).split(':'), c = [...q[1].split(','), ...q[2].split(',')].map(Number); PRO.r.push({ n: +q[0], c, t: +q[3], L }); } } } catch (e) {} return PRO; }
// rend la ligne complète si tous les trous du trajet sont connus
export function dejaFaits(S) { const M = gardes(); if (!M.g.length && !M.r.length) return null; const O = []; for (const q of S) { const P = q.P, a = P[0], b = P[P.length - 1]; if (q.trou) { const x = M.g.find(x => km_(x.c[0], x.c[1], a) && km_(x.c[2], x.c[3], b)) || M.g.find(x => km_(x.c[0], x.c[1], b) && km_(x.c[2], x.c[3], a)); if (!x) return null; O.push(...(km_(x.c[0], x.c[1], a) ? x.L : x.L.slice().reverse())); continue; }
    for (let i = 0; i < P.length;) { const x = i < P.length - 1 && M.r.find(x => { const z = P[i + x.n - 1]; return z && Math.abs(z[2] - x.t) < 2000 && km_(x.c[0], x.c[1], P[i]) && km_(x.c[2], x.c[3], z); }); if (x) { O.push(...x.L); i += x.n - 1; if (i >= P.length - 1) break; } else { O.push(P[i].slice(0, 2)); i++; } } } return O.length > 2 ? O : null; }
export function suit(P, m, fini) { const d = long(P); if (m === 'plane' || m === 'foot' || d > 1500e3 || P.length < 2) return 0; VOIES = VOIES || lireV(); const v = VOIES.find(x => pareil(x, P, m, d)); if (v) return v.L; if (!navigator.onLine) return 0;
  let x = [...ESSAIS.values()].find(x => pareil(x, P, m, d)); if (x) { if (x.fini_ && x.n < 3 && Date.now() - x.t > 60000) { x.fini_ = 0; x.fini = fini; avance(x); return 0; } return x.n ? 0 : null; }
  x = { k: m + P[0] + P[P.length - 1] + d, m, P: P.map(p => p.slice(0, 2)), a: xy(P[0]), b: xy(P[P.length - 1]), d, n: 0, t: 0, fini }; ESSAIS.set(x.k, x); avance(x); return null; }
