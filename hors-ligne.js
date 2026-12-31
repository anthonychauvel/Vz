// « Télécharger mon voyage » : le plan, le satellite et la Terre autour des étapes, rangés sur le téléphone.
// Règles d’OpenFreeMap (31/12/2026) : lancé par l’utilisateur, 3 000 morceaux et 50 Mo au plus, 4 demandes à la fois. On applique les mêmes à Sentinel.
export const VOYAGE = 'labo-voyage';
const MAX = 3000, MO = 50e6, FILES = 4;
const OFM = [[0, 9, 40], [10, 11, 25], [12, 13, 10], [14, 14, 6]], SAT = [[5, 9, 60], [10, 11, 25], [12, 13, 14], [14, 14, 9]];   // zoom de … à …, rayon en km
const tx = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z), ty = (lat, z) => { const s = lat * Math.PI / 180; return Math.floor((1 - Math.asinh(Math.tan(s)) / Math.PI) / 2 * 2 ** z); };
function zone(S, p, R) { for (const [a, b, km] of R) for (let z = a; z <= b; z++) { const dy = km / 111, dx = dy / Math.cos(p[1] * Math.PI / 180); for (let x = tx(p[0] - dx, z); x <= tx(p[0] + dx, z); x++) for (let y = ty(p[1] + dy, z); y <= ty(p[1] - dy, z); y++) S.add(`${z}/${x}/${y}`); } }
// le long d’un trajet : une bande étroite, moins détaillée
function bande(S, L, a, b) { for (let z = a; z <= b; z++) for (const p of L) { const x = tx(p[0], z), y = ty(p[1], z); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) S.add(`${z}/${x + i}/${y + j}`); } }
export function liste(villes, lignes, vols) { const P = new Set(), S = new Set(), T = new Set();
  for (const v of villes) { zone(P, v, OFM); zone(S, v, SAT); } for (const L of lignes) { bande(P, L, 8, 11); bande(S, L, 6, 11); } for (const L of vols) { bande(S, L, 5, 8); bande(T, L, 4, 5); } for (const v of villes) bande(T, [v], 4, 5);
  return { P: [...P], S: [...S], T: [...T] }; }
const reessaie = async (f, n = 3) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= n - 1 || e.name === 'AbortError') throw e; await new Promise(r => setTimeout(r, 700 * (i + 1))); } };
export async function telecharge(L, terre, suivi, signal) {
  if (L.P.length > MAX || L.S.length > MAX) throw new Error('trop grand'); try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
  const c = await caches.open(VOYAGE), deja = new Set((await c.keys()).map(r => r.url)); let ok = 0, manque = 0, poids = { P: 0, S: 0, T: 0 };
  const st = await reessaie(() => fetch('https://tiles.openfreemap.org/planet?n=' + Date.now(), { signal })), sj = await st.json(), modele = sj.tiles[0]; await c.put('https://tiles.openfreemap.org/planet', new Response(JSON.stringify(sj), { headers: { 'Content-Type': 'application/json' } }));
  const total = L.P.length + L.S.length + L.T.length + 1, W = [...L.P.map(k => ['P', k]), ...L.S.map(k => ['S', k]), ...L.T.map(k => ['T', k])]; suivi(0, total, 0);
  await terre.tete(c, signal); ok++;
  const un = async ([g, k]) => { const [z, x, y] = k.split('/'), cle = g === 'P' ? 'https://tiles.openfreemap.org/z/' + k : g === 'S' ? `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg` : new URL('data/terre/' + k, location.href).href; if (deja.has(cle)) return;
    if (g === 'T') { poids.T += await terre.un(c, cle, k, signal); return; } if (poids[g] > MO) throw new Error('trop lourd');
    const r = await reessaie(async () => { const r = await fetch(g === 'P' ? modele.replace('{z}', z).replace('{x}', x).replace('{y}', y) : cle, { signal }); if (!r.ok && r.status !== 404 && r.status !== 204) throw new Error('http ' + r.status); return r; }), b = r.ok && r.status !== 204 ? await r.arrayBuffer() : new ArrayBuffer(0); poids[g] += b.byteLength;
    await c.put(cle, new Response(b, { headers: { 'Content-Type': g === 'P' ? 'application/x-protobuf' : 'image/jpeg', 'Access-Control-Allow-Origin': '*', 'X-Poids': String(b.byteLength) } })); };
  let i = 0; await Promise.all(Array.from({ length: FILES }, async () => { while (i < W.length) { if (signal.aborted) throw new DOMException('arrêt', 'AbortError'); const w = W[i++]; try { await un(w); } catch (e) { if (e.name === 'AbortError') throw e; manque++; } ok++; suivi(ok, total, poids.P + poids.S + poids.T); } }));
  return { manque, total }; }
export async function taille() { let n = 0, k = 0; try { const c = await caches.open(VOYAGE); for (const q of await c.keys()) { const r = await c.match(q); n += +(r.headers.get('X-Poids') || 0); k++; } } catch (e) {} return { octets: n, morceaux: k }; }
export const efface = () => caches.delete(VOYAGE);
