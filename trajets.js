// Trajets : vrais tracés (routes, rails, lignes) et vrais véhicules.
// Véhicules : 3D-Modelle von Michael van Bonn, 3dcity.live, CC BY 4.0 (couleurs changées, fichiers allégés).
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

// ppm = taille à l’écran (points par mètre) ; rame = voitures dans l’ordre [modèle, longueur, retournée]
export const VEH = {
  voiture: { ic: '🚗', nom: 'Voiture', ppm: 24, rame: [['voiture', 4.6]], c: { paint: '#1d4ed8' } },
  taxi: { ic: '🚕', nom: 'Taxi', ppm: 24, rame: [['taxi', 4.6]], c: { paint: '#f5f7fa' } },
  bus: { ic: '🚌', nom: 'Bus', ppm: 13, rame: [['bus', 12.2]], c: { paint: '#1d4ed8', band: '#f8fafc' } },
  tram: { ic: '🚋', nom: 'Tram', ppm: 9, rame: [['tram-tete', 10.3], ['tram-milieu', 10.3], ['tram-tete', 10.3, 1]], c: { lower: '#0d9488' } },
  metro: { ic: '🚇', nom: 'Métro', ppm: 4.4, sous: 1, rame: [['train-tete', 27], ['train-milieu', 27], ['train-tete', 27, 1]], c: { front: '#6d28d9', stripe: '#6d28d9', paint: '#e8ebf0' } },
  train: { ic: '🚆', nom: 'Train', ppm: 4.4, rame: [['train-tete', 27], ['train-milieu', 27], ['train-milieu', 27], ['train-tete', 27, 1]], c: { front: '#1e3a8a', stripe: '#f97316', paint: '#f1f4f8' } }
};
// statut : mêmes couleurs que Vezoria (à réserver, réservé, payé)
export const TRAJETS = [
  { id: 'taxi', v: 'taxi', nom: 'Aéroport → Hôtel', p: [[12.2466, 41.7945], [12.4748, 41.8961]], s: 'todo' },
  { id: 'bus', v: 'bus', nom: 'Ligne 64 · Termini → Saint-Pierre', p: [[12.5010, 41.9012], [12.4600, 41.8995]], s: 'paid', ligne: ['bus', '^64$'] },
  { id: 'metro', v: 'metro', nom: 'Ligne A · Termini → Ottaviano', p: [[12.5013, 41.9010], [12.4587, 41.9094]], s: 'paid', ligne: ['subway', '^(M?A|MEA)$'], secours: [[12.5013, 41.9010], [12.4953, 41.9027], [12.4886, 41.9037], [12.4830, 41.9071], [12.4763, 41.9114], [12.4669, 41.9119], [12.4587, 41.9094]] },
  { id: 'tram', v: 'tram', nom: 'Ligne 8 · Venezia → Trastevere', p: [[12.4806, 41.8953], [12.4664, 41.8725]], s: 'booked', ligne: ['tram', '^8$'], secours: [[12.4806, 41.8953], [12.4757, 41.8938], [12.4720, 41.8899], [12.4690, 41.8850], [12.4668, 41.8790], [12.4664, 41.8725]] },
  { id: 'voiture', v: 'voiture', nom: 'Rome → Tivoli', p: [[12.5010, 41.9012], [12.7985, 41.9631]], s: 'todo' },
  { id: 'train', v: 'train', nom: 'Rome → Florence', p: [[12.5020, 41.9009], [11.2479, 43.7764]], s: 'booked', rail: 1 }
];

export const metres = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180); return Math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 111320); };
const long = L => L.reduce((s, p, i) => i ? s + metres(L[i - 1], p) : 0, 0);
const json = async (u, o, ms = 25000) => { const r = await fetch(u, { ...o, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('http ' + r.status); return r.json(); };
export const overpass = (q, ms = 30000) => Promise.any(['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'].map(u => json(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, ms).then(j => { if (!j.elements || !j.elements.length) throw new Error('vide'); return j; })));

// met bout à bout les tronçons d’une ligne, dans l’ordre
function chaine(W) { const S = []; let a = null; for (const w of W) { if (w.length < 2) continue; if (!a) { a = w.slice(); continue; } const f = a[a.length - 1], d = [metres(f, w[0]), metres(f, w[w.length - 1])]; if (Math.min(...d) < 60) { a.push(...(d[0] <= d[1] ? w : w.slice().reverse())); continue; }
    const g = a[0], e = [metres(g, w[0]), metres(g, w[w.length - 1])]; if (Math.min(...e) < 60) { a.reverse(); a.push(...(e[0] <= e[1] ? w : w.slice().reverse())); continue; } S.push(a); a = w.slice(); } if (a) S.push(a); return S; }
const proche = (L, p) => { let m = 1e9, i = 0; L.forEach((q, k) => { const d = metres(q, p); if (d < m) { m = d; i = k; } }); return [i, m]; };
async function ligne(t) { const [a, b] = t.p, x = t.p.map(p => p[0]), y = t.p.map(p => p[1]), m = .004, bb = [Math.min(...y) - m, Math.min(...x) - m, Math.max(...y) + m, Math.max(...x) + m].map(v => v.toFixed(5)).join(',');
  const j = await overpass(`[out:json][timeout:25];relation["route"="${t.ligne[0]}"]["ref"~"${t.ligne[1]}"](${bb});out geom;`); let best = null;
  for (const r of j.elements) for (const L of chaine((r.members || []).filter(m => m.type === 'way' && m.geometry && !/platform|stop/.test(m.role || '')).map(m => m.geometry.filter(Boolean).map(g => [g.lon, g.lat])))) { const [i, di] = proche(L, a), [k, dk] = proche(L, b); if (i === k) continue; const c = i < k ? L.slice(i, k + 1) : L.slice(k, i + 1).reverse(), n = di + dk + (i < k ? 0 : 150); if (di < 600 && dk < 600 && long(c) < metres(a, b) * 2.6 && (!best || n < best.n)) best = { n, c }; }
  if (!best) throw new Error('ligne'); return best.c; }
const route = async p => (await json(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${p.map(q => q.join(',')).join(';')}?overview=full&geometries=geojson`)).routes[0].geometry.coordinates;
const rail = async p => (await json('https://brouter.de/brouter?lonlats=' + p.map(q => q.join(',')).join('|') + '&profile=rail&alternativeidx=0&format=geojson', {}, 40000)).features[0].geometry.coordinates.map(q => [q[0], q[1]]);
// renvoie { L, simple } ; simple = vrai tracé introuvable, on dessine une ligne simplifiée (et on le dit)
export async function trace(t, depart) { const p = depart || t.p; let L = null;
  try { L = await (t.ligne ? ligne(t) : t.rail ? rail(p) : route(p)); } catch (e) { if (t.ligne && t.v === 'bus') try { L = await route(p); } catch (e2) {} }
  if (L && L.length > 2 && long(L) < metres(p[0], p[p.length - 1]) * 4) return { L: L.map(q => [+q[0].toFixed(5), +q[1].toFixed(5)]).filter((q, i, A) => !i || q[0] !== A[i - 1][0] || q[1] !== A[i - 1][1]) }; return { L: t.secours || p, simple: 1 }; }

/* ───────── modèles ───────── */
const cache = {}, charge = n => cache[n] || (cache[n] = new GLTFLoader().loadAsync(`data/vehicules/${n}.glb`).then(g => g.scene).catch(e => { delete cache[n]; throw e; }));
let tache; const ombre = (l, w) => { if (!tache) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 9; x.shadowOffsetX = 500; x.fillRect(-486, 14, 100, 36); tache = new THREE.CanvasTexture(c); }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(l * 1.28, w * 1.78), new THREE.MeshBasicMaterial({ map: tache, transparent: true, depthWrite: false })); o.rotation.set(-Math.PI / 2, 0, Math.PI / 2); return o; };
export async function rame(v) { const V = VEH[v]; return Promise.all(V.rame.map(async ([n, l, inv]) => { const s = (await charge(n)).clone(true), g = new THREE.Group(); s.rotation.y = inv ? -Math.PI / 2 : Math.PI / 2;
    s.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.material = o.material.clone(); const m = o.material, c = V.c[m.name]; if (c) m.color.set(c); m.metalness = /rim|steel|chrome/.test(m.name) ? .6 : 0; m.roughness = /glass|gloss|screen/.test(m.name) ? .28 : /paint|lower|upper|front|band/.test(m.name) ? .35 : .7; });
    g.add(ombre(l, 2.8), s); return { g, l }; })); }
