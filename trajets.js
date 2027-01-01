// Trajets : vrais tracés (routes, rails, lignes) et vrais véhicules.
// Véhicules dessinés pour Vezoria (vehicules.js).
// ppm = taille à l’écran (points par mètre) ; rame = voitures dans l’ordre [modèle, longueur, retournée]
export const VEH = {
  voiture: { ic: '🚗', nom: 'Voiture', ppm: 24, ex: 1.8, mini: 24, rame: [['voiture', 4.6]], c: { paint: '#1d4ed8' } },
  taxi: { ic: '🚕', nom: 'Taxi', ppm: 24, ex: 1.8, mini: 24, rame: [['taxi', 4.6]], c: { paint: '#f5f7fa' } },
  bus: { ic: '🚌', nom: 'Bus', ppm: 13, ex: 1.4, mini: 36, rame: [['bus', 12.2]], c: { paint: '#1d4ed8', band: '#f8fafc' } },
  tram: { ic: '🚋', nom: 'Tram', ppm: 9, ex: 1.3, mini: 48, rame: [['tram-tete', 10.3], ['tram-milieu', 10.3], ['tram-tete', 10.3, 1]], c: { lower: '#0d9488' } },
  metro: { ic: '🚇', nom: 'Métro', ppm: 3.7, ex: 1.2, mini: 66, sous: 1, rame: [['metro-tete', 20], ['metro-milieu', 20], ['metro-tete', 20, 1]], c: { front: '#6d28d9', stripe: '#6d28d9', paint: '#e8ebf0' } },
  cabine: { ic: '🚡', nom: 'Téléphérique', ppm: 16, ex: 1.5, mini: 34, rame: [['cabine', 5.6]], c: { paint: '#facc15' } },
  bateau: { ic: '⛴️', nom: 'Bateau', ppm: 9, ex: 1.5, mini: 46, rame: [['bateau', 24]], c: {} },
  train: { ic: '🚆', nom: 'Train', ppm: 3.7, ex: 1.2, mini: 84, rail: 1, rame: [['train-tete', 27], ['train-milieu', 27], ['train-milieu', 27], ['train-tete', 27, 1]], c: { front: '#1e3a8a', stripe: '#f97316', paint: '#f1f4f8' } }
};
// statut : mêmes couleurs que Vezoria (à réserver, réservé, payé)
export const TRAJETS = [
  { id: 'taxi', v: 'taxi', nom: 'Aéroport → Hôtel', p: [[12.2466, 41.7945], [12.4748, 41.8961]], s: 'todo' },
  { id: 'bus', v: 'bus', nom: 'Ligne 64 · Termini → Saint-Pierre', p: [[12.5010, 41.9012], [12.4600, 41.8995]], s: 'paid', ligne: ['bus', '^64$'] },
  { id: 'metro', v: 'metro', nom: 'Ligne A · Termini → Ottaviano', p: [[12.5013, 41.9010], [12.4587, 41.9094]], s: 'paid', ligne: ['subway', '^(M?A|MEA)$'], secours: [[12.5013, 41.9010], [12.4953, 41.9027], [12.4886, 41.9037], [12.4830, 41.9071], [12.4763, 41.9114], [12.4669, 41.9119], [12.4587, 41.9094]] },
  { id: 'tram', v: 'tram', nom: 'Ligne 8 · Venezia → Trastevere', p: [[12.4806, 41.8953], [12.4664, 41.8725]], s: 'booked', ligne: ['tram', '^8$'], secours: [[12.4806, 41.8953], [12.4757, 41.8938], [12.4720, 41.8899], [12.4690, 41.8850], [12.4668, 41.8790], [12.4664, 41.8725]] },
  { id: 'bateau', v: 'bateau', nom: 'La Valette → Les Trois Cités', p: [[14.5132, 35.8950], [14.5203, 35.8842]], s: 'todo' },
  { id: 'voiture', v: 'voiture', nom: 'Rome → Tivoli', p: [[12.5010, 41.9012], [12.7985, 41.9631]], s: 'todo' },
  { id: 'train', v: 'train', nom: 'Rome → Florence', p: [[12.5020, 41.9009], [11.2479, 43.7764]], s: 'booked', rail: 1 }
];

export const metres = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180); return Math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 111320); };
const long = L => L.reduce((s, p, i) => i ? s + metres(L[i - 1], p) : 0, 0);
const json = async (u, o, ms = 25000) => { const r = await fetch(u, { ...o, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('http ' + r.status); return r.json(); };
// deux serveurs d’abord, un troisième en secours
// pas plus de deux demandes à la fois (au-delà, le service refuse) ; ce que l’utilisateur attend passe devant
let ovN = 0; const ovF = []; const ovVa = () => { while (ovN < 2 && ovF.length) { const x = ovF.shift(); ovN++; x(); } };
// le robot (robot/lignes.mjs) passe par sa propre file, plus lente et plus patiente
let voie = null; export const parLeRobot = f => { voie = f; };
export const overpass = (q, ms, vite) => voie ? voie(q) : new Promise((ok, ko) => { ovF[vite ? 'unshift' : 'push'](() => overpass_(q, ms).then(ok, ko).finally(() => { ovN--; ovVa(); })); ovVa(); });
const overpass_ = (q, ms = 30000) => demande_(q, ms, ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']).catch(() => demande_(q, ms, ['https://overpass.private.coffee/api/interpreter']));
const demande_ = (q, ms, U) => Promise.any(U.map(u => json(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, ms).then(j => { if (!j.elements || !j.elements.length) throw new Error('vide'); return j; })));

// met bout à bout les tronçons d’une ligne, dans l’ordre
function chaine(W) { const S = []; let a = null; for (const w of W) { if (w.length < 2) continue; if (!a) { a = w.slice(); continue; } const f = a[a.length - 1], d = [metres(f, w[0]), metres(f, w[w.length - 1])]; if (Math.min(...d) < 60) { a.push(...(d[0] <= d[1] ? w : w.slice().reverse())); continue; }
    const g = a[0], e = [metres(g, w[0]), metres(g, w[w.length - 1])]; if (Math.min(...e) < 60) { a.reverse(); a.push(...(e[0] <= e[1] ? w : w.slice().reverse())); continue; } S.push(a); a = w.slice(); } if (a) S.push(a); return S; }
const proche = (L, p) => { let m = 1e9, i = 0; L.forEach((q, k) => { const d = metres(q, p); if (d < m) { m = d; i = k; } }); return [i, m]; };
async function ligne(t) { const [a, b] = t.p, x = t.p.map(p => p[0]), y = t.p.map(p => p[1]), m = .004, bb = [Math.min(...y) - m, Math.min(...x) - m, Math.max(...y) + m, Math.max(...x) + m].map(v => v.toFixed(5)).join(',');
  const j = await overpass(`[out:json][timeout:25];relation["route"="${t.ligne[0]}"]["ref"~"${t.ligne[1]}"](${bb});out geom;`); let best = null;
  for (const r of j.elements) for (const L of chaine((r.members || []).filter(m => m.type === 'way' && m.geometry && !/platform|stop/.test(m.role || '')).map(m => m.geometry.filter(Boolean).map(g => [g.lon, g.lat])))) { const [i, di] = proche(L, a), [k, dk] = proche(L, b); if (i === k) continue; const c = i < k ? L.slice(i, k + 1) : L.slice(k, i + 1).reverse(), n = di + dk + (i < k ? 0 : 150); if (di < 600 && dk < 600 && long(c) < metres(a, b) * 2.6 && (!best || n < best.n)) best = { n, c }; }
  if (!best) throw new Error('ligne'); return best.c; }
// deux services publics : si le premier ne répond pas, on essaie le second
const route = async p => { const q = `/route/v1/driving/${p.map(q => q.join(',')).join(';')}?overview=full&geometries=geojson`; let j; try { j = await json('https://routing.openstreetmap.de/routed-car' + q, {}, 8000); } catch (e) { j = await json('https://router.project-osrm.org' + q, {}, 8000); } return j.routes[0].geometry.coordinates; };
// par les gares de la ligne : sans elles, Heathrow → Paddington passait par la Piccadilly line. Un détour (mauvaise voie) : on garde la ligne de gare en gare.
const long_ = L => L.reduce((s, q, i) => i ? s + metres(L[i - 1], q) : 0, 0), railVia = async V => { const L = await rail(V); if (!(long_(L) < long_(V) * 1.25)) throw new Error('détour'); return L; };
const rail = async p => (await json('https://brouter.de/brouter?lonlats=' + p.map(q => q.join(',')).join('|') + '&profile=rail&alternativeidx=0&format=geojson', {}, 40000)).features[0].geometry.coordinates.map(q => [q[0], q[1]]);
// à pied, avec les traversées en bateau repérées : { L, m, S: [{ b: 1 si bateau, L, m, nom }] }. Un bateau n’est jamais une marche.
export async function pietons(p, ms = 9000) { const j = await json('https://routing.openstreetmap.de/routed-foot/route/v1/foot/' + p.map(q => q.map(x => x.toFixed(5)).join(',')).join(';') + '?overview=false&steps=true&geometries=geojson', {}, ms), S = [];
  for (const l of j.routes[0].legs) for (const e of l.steps) { const g = e.geometry.coordinates, b = e.mode === 'ferry' ? 1 : 0; let d = S[S.length - 1]; if (!d || d.b !== b) S.push(d = { b, L: g.slice(0, 1), m: 0, nom: '' }); d.L.push(...g.slice(d.L.length > 1 || d.L[0] === g[0] ? 1 : 0)); d.m += e.distance; if (b && e.name && !d.nom) d.nom = e.name; }
  const T = S.filter(d => d.L.length > 1 && d.m > 1); for (const d of T) d.m = Math.round(d.m); if (!T.length) throw new Error('vide'); return { L: T.flatMap(d => d.L), m: T.reduce((s, d) => s + d.m, 0), S: T }; }
const bac = async p => { const B = (await pietons(p, 25000)).S.filter(d => d.b).sort((a, b) => b.m - a.m)[0]; if (!B) throw new Error('bateau'); return B.L; };
import { parRues } from './rues.js?v=1';
// renvoie { L, simple } ; simple = vrai tracé introuvable, on dessine une ligne simplifiée (et on le dit)
export async function trace(t, depart) { const p = depart || t.p; let L = null;
  try { L = await (t.ligne ? ligne(t) : t.via ? railVia(t.via) : t.rail ? rail(p) : t.v === 'bateau' ? bac(p) : route(p)); } catch (e) { if (t.ligne && t.v === 'bus') try { L = await route(p); } catch (e2) {} }
  if (!L && !t.rail && !t.sous && /^(voiture|taxi|bus)$/.test(t.v)) try { const R = await parRues(p, true); if (R) L = R.L; } catch (e) {}
  if (L && L.length > (t.v === 'bateau' ? 1 : 2) && long(L) < metres(p[0], p[p.length - 1]) * 4) return { L: L.map(q => [+q[0].toFixed(5), +q[1].toFixed(5)]).filter((q, i, A) => !i || q[0] !== A[i - 1][0] || q[1] !== A[i - 1][1]) }; return { L: t.secours || p, simple: 1 }; }

