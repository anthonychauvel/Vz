// Labo du globe : essais hors de Vezoria. Voyage de démo, aucun vrai carnet, aucune clé, aucun service Esri.
import { CREDIT, tuile, couvert } from './orthos.js?v=4';
import { VEH, TRAJETS, trace, overpass, pietons } from './trajets.js?v=7';
import { TYPES as TP, construis, garde as tpGarde, trouve, portion } from './transports.js?v=4';
import { importe, memeVille } from './voyage.js?v=5';
import { gens, arrets } from './live.js?v=4';
import { VOYAGE, liste, telecharge, taille, efface } from './hors-ligne.js?v=1';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const attendre = ms => new Promise(r => setTimeout(r, ms));
const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const ranger = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let tt; const toast = (t, ms = 3200) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); };

/* ───────── Voyage de démo ───────── */
// mêmes couleurs que la légende « Ma carte de préparation » de Vezoria
const COUL = { yes: '#a78bfa', no: '#ef4444', mix: '#ec4899', todo: '#f97316', booked: '#facc15', paid: '#22c55e', hotel: '#3b82f6', tri: '#cbd5e1' }, STATUT = { todo: 'À réserver', booked: 'Réservé', paid: 'Payé' }, TRI = { yes: 'Gardée', mix: 'À discuter', no: 'Écartée' };
const LIEUX = [
  { id: 'hotel', type: 'hotel', ic: '🛏️', nom: 'Hôtel de démo', s: 'paid', p: [12.4748, 41.8961] },
  { id: 'pantheon', type: 'visite', ic: '🎟️', nom: 'Panthéon', s: 'paid', p: [12.47685, 41.89861] },
  { id: 'trevi', type: 'visite', ic: '⛲', nom: 'Fontaine de Trevi', s: 'yes', p: [12.48331, 41.90093] },
  { id: 'resto', type: 'resto', ic: '🍝', nom: 'Trattoria de démo', s: 'todo', p: [12.4774, 41.8999] },
  { id: 'altemps', type: 'visite', ic: '🏛️', nom: 'Palais Altemps', s: 'no', p: [12.4729, 41.9010] },
  { id: 'navona', type: 'visite', ic: '💬', nom: 'Place Navone', s: 'mix', p: [12.47308, 41.89893] },
  { id: 'ange', type: 'visite', ic: '🎟️', nom: 'Château Saint-Ange', s: 'booked', p: [12.46627, 41.90306] },
  { id: 'pierre', type: 'visite', ic: '⛪', nom: 'Basilique Saint-Pierre', s: 'yes', p: [12.45334, 41.90216] }
];
const ETATS = lire('labo-etats-1') || {}, etat = l => ETATS[l.id] || l.s, payant = l => l.type !== 'hotel' && !!STATUT[etat(l)];
const groupe = l => l.type === 'hotel' ? 'hotel' : payant(l) ? 'act' : etat(l);
const CACHES = new Set(lire('labo-caches-1') || ['no']), visible = l => !CACHES.has(groupe(l));
const HOTEL = lire('labo-hotel-1'); if (HOTEL) Object.assign(LIEUX[0], HOTEL);   // l’adresse saisie reste sur ce téléphone
const DEMO = { id: 'demo', demo: true, titre: 'Rome', debut: '2027-05-14', fin: '2027-05-16', gens: [{ nom: 'Toi', c: '#f97316' }, { nom: 'Léa', c: '#0d9488' }], T: [], villes: [{ nom: 'Rome', debut: '2027-05-14', fin: '2027-05-16', p: [12.479, 41.899], hotel: LIEUX[0], visites: LIEUX.slice(1) }] };
const PERSO = lire('labo-voyage-perso'), TRIP = PERSO || DEMO;
// chaque ville garde ses propres objets « lieu » ; LIEUX contient toujours ceux de la ville affichée
if (PERSO) for (const v of TRIP.villes) if (v.hotel) { const m = lire('labo-hotel-' + v.hotel.id); v.hotel = { type: 'hotel', ic: '🛏️', p: v.p, ...v.hotel, ...(m || {}) }; }
const hotelDe = v => v.hotel || null; let VC = TRIP.villes[0]; const lieuxDe = v => [v.hotel || { id: 'sans-' + v.nom, type: 'hotel', ic: '🏘️', nom: 'Hôtel à choisir', s: 'todo', p: v.p, vide: 1 }, ...v.visites]; if (PERSO) LIEUX.splice(0, LIEUX.length, ...lieuxDe(VC));
const vus = new Set(lire('labo-vus') || []);
const couleur = l => l.type === 'hotel' ? COUL.hotel : COUL[etat(l)];

/* ───────── Terre à nous : un seul fichier rangé dans l’appli (image NASA Blue Marble) ───────── */
// Le fichier fait 28 Mo, mais on n’en lit que les morceaux affichés (requêtes « Range ») ; si l’hébergeur ne sait pas faire, on le lit en entier une fois.
const FT = 'data/terre.bin?v=2'; let tout = null, tete = null;
async function octets(a, n) { if (tout) return (await tout).slice(a, a + n); const r = await fetch(FT, { headers: { Range: `bytes=${a}-${a + n - 1}` } }); if (!r.ok) throw new Error('terre ' + r.status); const b = await r.arrayBuffer(); if (r.status === 206) return b; tout = Promise.resolve(b); return b.slice(a, a + n); }
const garde = async k => { try { const r = await (await caches.open(VOYAGE)).match(new URL('data/terre/' + k, location.href).href); return r ? await r.arrayBuffer() : null; } catch (e) { return null; } };
const terre = () => tete || (tete = garde('tete').then(b => b || octets(0, 1000000)).then(b => { const n = new DataView(b).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); return { b, i: j.i, o: 4 + n }; }).catch(e => { tete = null; throw e; }));
maplibregl.addProtocol('terre', async q => { const t = await terre(), e = t.i[q.url.slice(8)]; if (!e) throw new Error('hors du paquet'); const a = t.o + e[0]; return { data: a + e[1] <= t.b.byteLength ? t.b.slice(a, a + e[1]) : (await garde(q.url.slice(8))) || await octets(a, e[1]) }; });
// pour le téléchargement : la Terre entière jusqu’au zoom 3, puis des morceaux plus fins autour du voyage
const terreGarde = { async tete(c, signal) { const t = await terre(), e = Object.entries(t.i).filter(([k]) => +k.split('/')[0] <= 3).reduce((m, [, v]) => Math.max(m, v[0] + v[1]), 0) + t.o; if (t.b.byteLength >= e && await garde('tete')) return; const b = await octets(0, e); await c.put(new URL('data/terre/tete', location.href).href, new Response(b, { headers: { 'X-Poids': String(b.byteLength) } })); },
  async un(c, cle, k) { const t = await terre(), e = t.i[k]; if (!e) return 0; const b = await octets(t.o + e[0], e[1]); await c.put(cle, new Response(b, { headers: { 'X-Poids': String(b.byteLength) } })); return b.byteLength; } };

maplibregl.addProtocol('pres', async (q, a) => ({ data: await tuile(q.url.slice(7), a.signal) }));

const vide = { type: 'FeatureCollection', features: [] };
const Z = (...a) => ['interpolate', ['linear'], ['zoom'], ...a];
const route = (id, classes, c, w, min) => ({ id, type: 'line', source: 'plan', 'source-layer': 'transportation', minzoom: min, metadata: { plan: 1 },
  filter: ['in', ['get', 'class'], ['literal', classes]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': w } });
// murs et toits : teintes variées selon la hauteur de l’immeuble
const HB = ['coalesce', ['get', 'render_height'], 6], TEINTE = L => ['match', ['%', ['round', ['*', HB, 3]], L.length], ...L.slice(1).flatMap((c, i) => [i + 1, c]), L[0]];
const MUR = TEINTE(['#e9e3d8', '#e4ddd0', '#ece7de', '#e6ddd3', '#e8e1d2']), TOIT = TEINTE(['#f6f1e8', '#f3ebe0', '#f8f4ed', '#f1e8de', '#f5efe3']);
const NOM = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']];
// notre style de carte. Pas de « glyphs » : les noms sont dessinés avec la police du téléphone, rien à télécharger
const style = {
  version: 8, projection: { type: 'globe' }, light: { anchor: 'viewport', intensity: 0.35, position: [1.2, 210, 35] },
  sky: { 'atmosphere-blend': Z(0, 1, 5, 1, 7, 0) },
  sources: {
    terre: { type: 'raster', tiles: ['terre://{z}/{x}/{y}'], tileSize: 512, maxzoom: 5, attribution: 'Terre : NASA Blue Marble' },
    // Sentinel-2 cloudless 2016 (couche sans année) : CC BY 4.0. Les années suivantes sont réservées au non commercial.
    sat: { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14,
      attribution: '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> par <a href="https://eox.at" target="_blank" rel="noopener">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017)' },
    pres: { type: 'raster', tiles: ['pres://{z}/{x}/{y}'], tileSize: 256, minzoom: 11, maxzoom: 19, attribution: CREDIT },
    plan: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' },
    pays: { type: 'geojson', data: 'data/pays.json?v=2', attribution: 'Natural Earth' }, villes: { type: 'geojson', data: vide },
    bat: { type: 'geojson', data: vide }, trace: { type: 'geojson', data: vide }, tp: { type: 'geojson', data: vide, attribution: 'Transports : © OpenStreetMap' }, 'tp-a': { type: 'geojson', data: vide }, trajet: { type: 'geojson', data: vide, attribution: 'Véhicules 3D : <a href="https://3dcity.live" target="_blank" rel="noopener">Michael van Bonn, 3dcity.live</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">CC BY 4.0</a>, couleurs changées' }, vol: { type: 'geojson', data: vide }
  },
  layers: [
    { id: 'fond', type: 'background', paint: { 'background-color': Z(8.4, '#0b2a4a', 9.2, '#f2efe8') } },
    { id: 'terre', type: 'raster', source: 'terre', maxzoom: 10, paint: { 'raster-fade-duration': 0, 'raster-opacity': Z(8.8, 1, 9.8, 0) } },
    { id: 'verdure', type: 'fill', source: 'plan', 'source-layer': 'landcover', minzoom: 8, metadata: { plan: 1 }, paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#cfe3bf', 'grass', '#dcebc9', 'sand', '#f4e7bd', 'ice', '#ffffff', '#e6eedb'], 'fill-opacity': Z(8.4, 0, 9.4, 0.9) } },
    { id: 'parc', type: 'fill', source: 'plan', 'source-layer': 'park', minzoom: 9, metadata: { plan: 1 }, paint: { 'fill-color': '#d3e8c4', 'fill-opacity': 0.6 } },
    { id: 'eau', type: 'fill', source: 'plan', 'source-layer': 'water', minzoom: 8, metadata: { plan: 1 }, filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': '#a9d3ea', 'fill-opacity': Z(8.4, 0, 9.4, 1) } },
    { id: 'riviere', type: 'line', source: 'plan', 'source-layer': 'waterway', minzoom: 9, metadata: { plan: 1 }, filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'line-color': '#a9d3ea', 'line-width': Z(9, 0.6, 16, 4) } },
    // de loin, Sentinel prend le relais de l’image de la NASA dans les deux modes ; de près, seulement en mode Satellite
    { id: 'sat-loin', type: 'raster', source: 'sat', minzoom: 4.8, maxzoom: 10, paint: { 'raster-opacity': Z(4.8, 0, 5.8, 1, 8.8, 1, 9.8, 0) } },
    { id: 'sat', type: 'raster', source: 'sat', minzoom: 5, layout: { visibility: 'none' }, paint: { 'raster-opacity': Z(5, 0, 6, 1, 14.1, 1, 14.8, 0) } },
    { id: 'pres', type: 'raster', source: 'pres', minzoom: 11, layout: { visibility: 'none' }, paint: { 'raster-opacity': Z(11, 0, 12, 1) } },
    route('chemin', ['path', 'track'], '#d9cdb8', Z(14, 0.6, 18, 3), 14),
    route('rue', ['minor', 'service', 'pedestrian'], '#ffffff', Z(12, 0.5, 15, 3, 18, 12), 12),
    route('rail', ['rail', 'transit'], '#b9b4c4', Z(9, 0.5, 16, 2), 9),
    route('avenue', ['secondary', 'tertiary'], '#fff6dc', Z(9, 0.5, 15, 5, 18, 16), 9),
    route('grande', ['primary', 'trunk'], '#ffe2a0', Z(7, 0.5, 15, 6, 18, 18), 8.6),
    route('autoroute', ['motorway'], '#f8c471', Z(6, 0.6, 15, 7, 18, 20), 8.2),
    { id: 'frontiere', type: 'line', source: 'pays', filter: ['==', ['get', 'd'], 0], layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-opacity': Z(0, 0.35, 6, 0.6, 8, 0), 'line-width': Z(1, 0.6, 6, 1.4) } },
    { id: 'frontiere-d', type: 'line', source: 'pays', filter: ['==', ['get', 'd'], 1], layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-opacity': Z(0, 0.35, 6, 0.6, 8, 0), 'line-width': Z(1, 0.6, 6, 1.4), 'line-dasharray': [2, 2] } },
    { id: 'frontiere2', type: 'line', source: 'plan', 'source-layer': 'boundary', minzoom: 7, metadata: { plan: 1 }, filter: ['all', ['<=', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#9a8fa8', 'line-width': 1.2 } },
    { id: 'vol-b', type: 'line', source: 'vol', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#0b1a33', 'line-width': 5, 'line-opacity': 0.35 } },
    { id: 'vol', type: 'line', source: 'vol', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffd166', 'line-width': 2.5, 'line-dasharray': [1, 2] } },
    { id: 'trajet', type: 'line', source: 'trajet', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f97316', 'line-width': 6, 'line-opacity': 0.4 } },
    { id: 'trace-b', type: 'line', source: 'trace', minzoom: 5, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 8 } },
    { id: 'trace', type: 'line', source: 'trace', minzoom: 5, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2563eb', 'line-width': 4.5 } },
    { id: 'n-rue', type: 'symbol', source: 'plan', 'source-layer': 'transportation_name', minzoom: 15, layout: { 'symbol-placement': 'line', 'text-field': NOM, 'text-size': 12, 'text-font': ['sans-serif'] }, paint: { 'text-color': '#5d5a66', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } },
    { id: 'bat-tous', type: 'fill-extrusion', source: 'plan', 'source-layer': 'building', minzoom: 14, filter: ['!=', ['get', 'hide_3d'], true],
      paint: { 'fill-extrusion-color': MUR, 'fill-extrusion-opacity': 1, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.7, ['coalesce', ['get', 'render_height'], 6]], 'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.7, ['coalesce', ['get', 'render_min_height'], 0]] } },
    { id: 'toits', type: 'fill-extrusion', source: 'plan', 'source-layer': 'building', minzoom: 14.6, filter: ['!=', ['get', 'hide_3d'], true],
      paint: { 'fill-extrusion-color': TOIT, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': false, 'fill-extrusion-height': ['+', HB, 0.4], 'fill-extrusion-base': HB } },
    { id: 'bat', type: 'fill-extrusion', source: 'bat', minzoom: 14, paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-opacity': 0.96, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.7, ['get', 'h']], 'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.7, ['get', 'b']] } },
    { id: 'tp-b', type: 'line', source: 'tp', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': Z(9, 2, 13, 5, 17, 10), 'line-opacity': ['case', ['==', ['get', 'on'], 0], 0, 0.9] } },
    { id: 'tp', type: 'line', source: 'tp', layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'o'] }, paint: { 'line-color': ['get', 'c'], 'line-width': Z(9, 1.2, 13, 3, 17, 6), 'line-opacity': ['case', ['==', ['get', 'on'], 0], 0.18, 1] } },
    { id: 'tp-a', type: 'circle', source: 'tp-a', minzoom: 12, paint: { 'circle-radius': Z(12, 2.5, 16, 6), 'circle-color': '#ffffff', 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': 2.5 } },
    { id: 'tp-n', type: 'symbol', source: 'tp-a', minzoom: 13.5, layout: { 'text-field': ['get', 'n'], 'text-size': 12, 'text-font': ['sans-serif'], 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-max-width': 8 }, paint: { 'text-color': '#14213d', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } },
    { id: 'n-lieu', type: 'symbol', source: 'plan', 'source-layer': 'place', minzoom: 7.5, maxzoom: 16, filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'neighbourhood', 'quarter']]],
      layout: { 'text-field': NOM, 'text-size': ['match', ['get', 'class'], 'city', 17, 'town', 14, 12], 'text-font': ['sans-serif'], 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }, paint: { 'text-color': '#2b3350', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } },
    { id: 'n-ville', type: 'symbol', source: 'villes', maxzoom: 7.5, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 0, 2, 1, 3, 2, 4, 4, 5, 6, 6, 8]],
      layout: { 'text-field': ['get', 'n'], 'text-size': ['case', ['==', ['get', 'k'], 1], 14, 12], 'text-font': ['sans-serif'], 'symbol-sort-key': ['get', 'o'] }, paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b1a33', 'text-halo-width': 1.5 } }
  ]
};
const LOIN = { center: [12, 32], zoom: Math.min(2.2, Math.log2(Math.min(innerWidth, innerHeight * 0.7) / 190) + 0.12), pitch: 0, bearing: 0 };
const map = window.map = new maplibregl.Map({ container: 'carte', style, ...LOIN, maxPitch: 70, attributionControl: { compact: true }, canvasContextAttributes: { antialias: true } });

/* ───────── Villes à nous : noms sur le globe et recherche hors ligne ───────── */
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let VILLES = [];
const paysNom = (() => { try { const d = new Intl.DisplayNames(['fr'], { type: 'region' }); return c => { try { return c ? d.of(c) : ''; } catch (e) { return ''; } }; } catch (e) { return c => c; } })();
fetch('data/villes.json').then(r => r.json()).then(async v => {
  VILLES = v.map(x => ({ n: x[0], p: [x[1], x[2]], pop: x[4], c: x[5], q: ' ' + norm(x[0]) + ' ' + norm(x[7]) }));
  await pret; map.getSource('villes').setData({ type: 'FeatureCollection', features: v.map((x, i) => ({ type: 'Feature', properties: { n: x[0], r: x[3], k: x[6], o: i }, geometry: { type: 'Point', coordinates: [x[1], x[2]] } })) });
}).catch(() => toast('La liste des villes n’a pas pu être lue.'));
$('q').addEventListener('input', () => {
  const q = norm($('q').value), R = $('res'); R.innerHTML = ''; if (q.length < 2) return;
  const L = VILLES.filter(v => v.q.includes(' ' + q)).sort((a, b) => b.pop - a.pop).slice(0, 5);
  if (!L.length) { R.innerHTML = '<p>Pas dans la liste du labo.</p>'; return; }
  for (const v of L) { const b = document.createElement('button'); b.type = 'button'; b.textContent = v.n + (v.c ? ', ' + paysNom(v.c) : ''); b.onclick = () => { stop(); $('q').value = ''; $('q').blur(); R.innerHTML = ''; map.flyTo({ center: v.p, zoom: 12, pitch: 0, bearing: 0, duration: 3500 }); }; R.append(b); }
});

/* ───────── Bâtiments coloriés ───────── */
const M = 111320, K = Math.cos(41.9 * Math.PI / 180);
const metres = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180); return Math.hypot((a[0] - b[0]) * M * k, (a[1] - b[1]) * M); };
const dedans = (p, r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const bord = (p, r) => { const k = Math.cos(p[1] * Math.PI / 180); let m = 1e9; for (let i = 1; i < r.length; i++) { const ax = (r[i - 1][0] - p[0]) * M * k, ay = (r[i - 1][1] - p[1]) * M, dx = (r[i][0] - r[i - 1][0]) * M * k, dy = (r[i][1] - r[i - 1][1]) * M; const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(ax + t * dx, ay + t * dy)); } return m; };
const aire = r => { let s = 0; for (let i = 1; i < r.length; i++) s += (r[i - 1][0] - r[0][0]) * (r[i][1] - r[0][1]) - (r[i][0] - r[0][0]) * (r[i - 1][1] - r[0][1]); return Math.abs(s / 2) * M * M * Math.cos(r[0][1] * Math.PI / 180); };
const centre = r => { const n = r.length - 1; return [r.slice(0, n).reduce((s, q) => s + q[0], 0) / n, r.slice(0, n).reduce((s, q) => s + q[1], 0) / n]; };
const gonfle = (poly, k) => { const c = centre(poly[0]); return poly.map((r, i) => r.map(q => [c[0] + (q[0] - c[0]) * (i ? 2 - k : k), c[1] + (q[1] - c[1]) * (i ? 2 - k : k)])); };
const PRES = { hotel: 25, resto: 25, visite: 18 }, GRAND = { hotel: 12000, resto: 12000, visite: 60000 };   // trop loin ou trop grand : on garde le point plutôt que de colorier le mauvais bâtiment
const FORMES = lire('labo-formes-6') || {};   // forme gardée sur le téléphone : ensuite, plus besoin du réseau
// Le plan affiché regroupe des immeubles voisins en un seul bloc : la vraie forme de chaque bâtiment vient d’OpenStreetMap (Overpass), une seule fois.
const eg = (p, q) => p[0] === q[0] && p[1] === q[1];
const anneaux = W => { const L = W.map(w => w.slice()), O = []; while (L.length) { let a = L.shift(), ok = true; while (ok && !eg(a[0], a[a.length - 1])) { ok = false; for (let i = 0; i < L.length; i++) { const b = L[i], f = a[a.length - 1]; if (eg(b[0], f) || eg(b[b.length - 1], f)) { a = a.concat((eg(b[0], f) ? b : b.slice().reverse()).slice(1)); L.splice(i, 1); ok = true; break; } } } if (a.length > 3 && eg(a[0], a[a.length - 1])) O.push(a); } return O; };
const haut = t => { const n = v => { const x = parseFloat(String(v || '').replace(',', '.')); return x > 0 && x < 900 ? x : 0; }; return [n(t.height) || n(t['building:levels']) * 3.3, n(t.min_height) || n(t['building:min_level']) * 3.3]; };
let demande = null, tent = 0; let VILLE = { nom: VC.nom, p: VC.p };
function cherche() { if (demande || tent > 2 || map.getZoom() < 14 || LIEUX.every(l => FORMES[l.id] || !visible(l))) return; tent++; demande = chercheOSM().catch(() => { if (tent > 2) { for (const l of LIEUX) FORMES[l.id] = FORMES[l.id] || []; hauteurs(); } /* OpenStreetMap ne répond pas : on se débrouille avec le plan affiché */ }).finally(() => { demande = null; if (tent < 3 && LIEUX.some(l => !FORMES[l.id] && visible(l))) setTimeout(cherche, 2500); }); }
async function chercheOSM() {
  const L = LIEUX.filter(l => !FORMES[l.id] && visible(l)).slice(0, 8), boite = l => { const m = l.type === 'visite' ? 110 : 40, a = m / M, o = m / M / Math.cos(l.p[1] * rad); return [l.p[1] - a, l.p[0] - o, l.p[1] + a, l.p[0] + o].map(x => x.toFixed(6)).join(','); };
  const q = '[out:json][timeout:25];(' + L.map(l => `way["building"](${boite(l)});relation["building"](${boite(l)});` + (l.type === 'visite' ? `way["building:part"](${boite(l)});relation["building:part"](${boite(l)});` : '')).join('') + ');out tags geom;';
  const { B, P } = lisOSM((await overpass(q)).elements);
  for (const l of L) FORMES[l.id] = choisis(l, B, P);
  ranger('labo-formes-6', FORMES); peindre(); hauteurs(); if (LIEUX.some(l => !FORMES[l.id] && visible(l))) tent = Math.max(0, tent - 1);   // la suite au prochain passage
}
function lisOSM(E) { const B = [], P = [], pt = g => (g || []).filter(Boolean).map(x => [x.lon, x.lat]);
  for (const e of E) { const t = e.tags || {}, [h, b] = haut(t); let polys = [];
    if (e.type === 'way') { const a = pt(e.geometry); if (a.length > 3 && eg(a[0], a[a.length - 1])) polys = [[a]]; } else { const de = role => anneaux((e.members || []).filter(m => m.type === 'way' && ((m.role || 'outer') === role || (role === 'outer' && m.role === 'outline')) && m.geometry).map(m => pt(m.geometry))), trous = de('inner'); polys = de('outer').map(o => [o, ...trous.filter(i => dedans(i[0], o))]); }
    for (const p of polys) (t['building:part'] && !t.building ? P : B).push({ p, h, b, t, ref: e.type[0].toUpperCase() + e.id }); }
  return { B, P }; }
function choisis(l, B, P) { const C = B.map(x => ({ x, d: dedans(l.p, x.p[0]) ? 0 : bord(l.p, x.p[0]), a: aire(x.p[0]) })).filter(o => o.d <= PRES[l.type] && o.a <= GRAND[l.type] && o.a > 15).sort((a, b) => a.d + (a.a < 150 ? 15 : 0) - b.d - (b.a < 150 ? 15 : 0) || (l.type === 'visite' ? b.a - a.a : a.a - b.a));   // monument : le plus grand contour (il contient les autres) ; hôtel, restaurant : le plus petit, sans prendre un cabanon
    return C.length ? enForme(C[0].x, P) : []; }
function enForme(o, P) { const defaut = o.h || 14, parts = P.filter(x => dedans(centre(x.p[0]), o.p[0])), somme = parts.reduce((s, x) => s + aire(x.p[0]), 0);
    const T = [...(somme > aire(o.p[0]) * .6 ? [] : [o]), ...parts], arr = r => r.map(q => [+q[0].toFixed(6), +q[1].toFixed(6)]); const R = T.map(x => ({ p: x.p.map(arr), h: x.h || defaut, b: x.b && x.b < (x.h || defaut) ? x.b : 0 })); R[0].c = o.p.map(arr); return R; }
// Ce qui compte, c’est ce qui est AFFICHÉ : on colorie les volumes du plan qui sont sous le point ou dans le contour du bâtiment, à leur vraie hauteur.
// (OpenStreetMap et le plan n’ont pas toujours la même hauteur ni le même découpage : sans ça, la couleur reste cachée à l’intérieur.)
const FINI = lire('labo-fini-6') || {};
function hauteurs() {
  if (map.getZoom() < 14.2 || !map.isSourceLoaded('plan')) return; const vue = map.getBounds(), L = LIEUX.filter(l => FORMES[l.id] && !FINI[l.id] && vue.contains(l.p)); if (!L.length) return;
  const B = []; for (const f of map.querySourceFeatures('plan', { sourceLayer: 'building' })) { if (f.properties.hide_3d === true) continue; const G = f.geometry; for (const p of G.type === 'Polygon' ? [G.coordinates] : G.type === 'MultiPolygon' ? G.coordinates : []) { const x = p[0].map(q => q[0]), y = p[0].map(q => q[1]); B.push({ p, h: +f.properties.render_height || 6, b: +f.properties.render_min_height || 0, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }); } }
  if (!B.length) return; const net = r => r.map(q => [+q[0].toFixed(6), +q[1].toFixed(6)]);
  for (const l of L) { const F = FORMES[l.id], visite = l.type === 'visite', d0 = 300 / M, V = B.filter(x => x.x1 > l.p[0] - d0 * 1.4 && x.x0 < l.p[0] + d0 * 1.4 && x.y1 > l.p[1] - d0 && x.y0 < l.p[1] + d0).map(x => ({ ...x, a: aire(x.p[0]), m: centre(x.p[0]) }));
    const sous = visite || !F.length ? V.filter(x => x.a <= (visite ? 25000 : 4000) && dedans(l.p, x.p[0])) : [];   // volumes juste sous le point
    const C = [F.length ? F[0].c || F[0].p : null, ...(visite ? sous.map(x => x.p) : [])].filter(Boolean).sort((a, b) => aire(b[0]) - aire(a[0])), c = C[0]; let dans = [], h = 0;
    if (c) { const A = aire(c[0]), m = centre(c[0]), S = [m, ...c[0].map(q => [q[0] + (m[0] - q[0]) * .06, q[1] + (m[1] - q[1]) * .06])].filter(q => dedans(q, c[0])); dans = V.filter(x => x.a <= A * 1.15 && dedans(x.m, c[0])); if (S.length) h = Math.max(0, ...V.filter(x => S.filter(q => dedans(q, x.p[0])).length >= S.length * .4).map(x => x.h)); }
    const vu = new Set(), T = [...new Set([...sous, ...dans])].filter(x => { const k = [x.h, x.b, x.m.map(q => q.toFixed(6))].join('|'); return !vu.has(k) && vu.add(k); }).map(x => ({ p: x.p.map(net), h: x.h, b: x.b }));
    // le contour OpenStreetMap ne monte à la hauteur du plan que si aucun volume précis n’a été trouvé dedans
    FORMES[l.id] = [...F.map(x => ({ ...x, h: dans.length ? x.h : Math.max(x.h, h) })), ...T]; FINI[l.id] = 1; }
  ranger('labo-formes-6', FORMES); ranger('labo-fini-6', FINI); peindre(); }
// 40 cm de plus que le bâtiment, pas davantage : la couleur colle à ses murs
const serre = p => gonfle(p, 1 + .8 / Math.max(4, Math.sqrt(aire(p[0]))));
let cible = null; const pale = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .28 + 243 * .72).toString(16).padStart(2, '0')).join('');
function peindre() {
  // pendant la simulation : vert = déjà visité, couleur vive = où on va, pâle = le reste. Un bâtiment partagé par plusieurs lieux prend la couleur la plus importante.
  const simu = document.body.classList.contains('simu'), vu = l => simu && vus.has(l.id), rang = l => cible === l.id && !vu(l) ? 2 : vu(l) ? 1 : 0, teint = l => vu(l) ? '#22c55e' : cible && cible !== l.id ? pale(couleur(l)) : couleur(l), B = new Map();
  for (const l of LIEUX) if (visible(l) || vu(l)) for (const x of FORMES[l.id] || []) { const k = x.h + '|' + x.b + '|' + JSON.stringify(x.p[0].slice(0, 3)), r = rang(l); if (!B.has(k) || B.get(k).r < r) B.set(k, { r, l, x }); }
  const F = [...B.values()].map(({ l, x }) => ({ type: 'Feature', properties: { id: l.id, c: teint(l), h: x.h + 1.2, b: x.b }, geometry: { type: 'Polygon', coordinates: serre(x.p) } }));
  map.getSource('bat').setData({ type: 'FeatureCollection', features: F });
  for (const l of LIEUX) { l.el.style.setProperty('--c', vu(l) ? '#22c55e' : couleur(l)); l.el.className = l.el.className.replace(/ ?(carre|vue)/g, '') + (payant(l) ? ' carre' : '') + (vus.has(l.id) ? ' vue' : ''); l.mk.setLngLat(l.type !== 'visite' && forme(l) ? centre(FORMES[l.id][0].c ? FORMES[l.id][0].c[0] : FORMES[l.id][0].p[0]) : l.p); } places(); legende();
}
// l’icône se pose sur le toit
const forme = l => FORMES[l.id] && FORMES[l.id].length;
function places() { const z = map.getZoom(), mpp = 40075016 * Math.cos(map.getCenter().lat * Math.PI / 180) / (512 * 2 ** z), k = Math.max(0, Math.min(1, (z - 14) / .7));
  for (const l of LIEUX) { l.el.style.visibility = !visible(l) || z < 11.5 || (OBJ.marcheur && OBJ.marcheur.vu && metres(OBJ.marcheur.p, l.p) < 45) ? 'hidden' : ''; l.el.classList.toggle('mini', !!forme(l) && z > 14.6); const h = forme(l) ? Math.max(...FORMES[l.id].map(x => x.h)) : 0; l.mk.setOffset([0, -h * k / mpp * Math.sin(map.getPitch() * Math.PI / 180) - (h ? 14 : 0)]); } }
const ouvre = h => { const e = $('fiche'); $('modes').hidden = true; e.className = ''; e.innerHTML = `<button class="x" type="button" aria-label="Fermer">✕</button>${h}`; e.hidden = false; e.querySelector('.x').onclick = () => e.hidden = true; return e; };
const pastilles = (T, s) => `<div class="pas">${Object.entries(T).map(([k, n]) => `<button type="button" data-s="${k}" class="${k === s ? 'on' : ''}" style="--c:${COUL[k]}">${n}</button>`).join('')}</div>`;
function fiche(l) { const h = l.type === 'hotel', tri = !h && !payant(l), e = ouvre(`<h2>${l.ic} ${esc(l.nom)}</h2><p>${h ? 'Ton hébergement' : payant(l) ? 'Activité payante' : 'Visite'}${vus.has(l.id) ? ' · déjà vue' : ''}${forme(l) ? ` · ${Math.round(Math.max(...FORMES[l.id].map(x => x.h)))} m de haut` : FINI[l.id] ? ' · pas de bâtiment à cet endroit, le point reste' : ''}</p>`
    + (h ? `<form id="adr"><label for="a-q">Adresse exacte de l’hôtel</label><input id="a-q" value="${esc(l.adresse || '')}" placeholder="12 Via del Corso, Rome" autocomplete="off" enterkeyhint="search"><button class="act" type="submit">Trouver le bâtiment</button></form><p id="a-r" role="status">${l.precis ? esc(l.precis) : ''}</p><button class="act clair" type="button" id="a-t">Ce n’est pas le bon ? Toucher le bâtiment sur la carte</button>` : pastilles(tri ? TRI : STATUT, etat(l))));
  e.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { ETATS[l.id] = b.dataset.s; ranger('labo-etats-1', ETATS); peindre(); if (visible(l)) fiche(l); else { e.hidden = true; toast('Écartée : cachée de la carte. La légende permet de la revoir.'); } });
  if (h) { $('adr').onsubmit = ev => { ev.preventDefault(); $('a-q').blur(); parAdresse($('a-q').value.trim()); }; $('a-t').onclick = () => { e.hidden = true; choix = true; toast('Zoome si besoin, puis touche le bâtiment de l’hôtel.', 6000); map.easeTo({ center: LIEUX[0].p, zoom: Math.max(17.5, map.getZoom()), pitch: 0, duration: 900 }); }; } }

/* ───────── L’hôtel pile sur son bâtiment ───────── */
let choix = false;
const autour = (p, m) => { const a = m / M, o = a / Math.cos(p[1] * rad), b = [p[1] - a, p[0] - o, p[1] + a, p[0] + o].map(x => x.toFixed(6)).join(','); return `[out:json][timeout:25];(way["building"](${b});relation["building"](${b}););out tags geom;`; };
function poseHotel(p, x, P, infos) { const l = LIEUX[0]; Object.assign(l, { p }, infos); ranger(TRIP.demo ? 'labo-hotel-1' : 'labo-hotel-' + l.id, { p, adresse: l.adresse, nom: l.nom, precis: l.precis }); if (l.vide) { l.vide = 0; l.nom = l.nom === 'Hôtel à choisir' ? 'Mon hôtel' : l.nom; VC.hotel = l; } FORMES[l.id] = x ? enForme(x, P || []) : []; delete FINI[l.id]; if (!x) FINI[l.id] = 1; ranger('labo-formes-6', FORMES); ranger('labo-fini-6', FINI); peindre(); map.once('idle', hauteurs); }
const num = s => (String(s || '').match(/\d+\s*[a-zA-Z]?(?![\da-zA-Z])/) || [''])[0].replace(/\s/g, '').toLowerCase();
// adresse → le numéro exact → LE bâtiment qui porte ce numéro. Si le numéro n’est pas trouvé, on ne colorie rien au hasard : on demande de toucher le bâtiment.
async function parAdresse(q) { const R = t => { const e = $('a-r'); if (e) e.textContent = t; }; if (q.length < 6) return R('Écris le numéro, la rue et la ville.'); R('Recherche…'); const n = num(q.replace(/\b\d{5}\b/g, ''));
  try { const c = map.getCenter(), j = await (await fetch('https://photon.komoot.io/api/?lang=fr&limit=8&q=' + encodeURIComponent(q) + `&lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}`, { signal: AbortSignal.timeout(12000) })).json(), F = j.features || [], pr = f => f.properties || {}, f = (n && F.find(x => num(pr(x).housenumber) === n)) || (!n && F.find(x => /hotel|hostel|guest_house|apartment|motel/.test(pr(x).osm_value || ''))) || null;
    if (!f) { if (!F.length) return R('Adresse introuvable. Vérifie la rue et la ville, ou touche le bâtiment sur la carte.'); const p = F[0].geometry.coordinates; poseHotel(p, null, null, { adresse: q, precis: n ? `Rue trouvée, mais pas le numéro ${n} : touche le bâtiment sur la carte.` : 'Ajoute le numéro de la rue pour trouver le bâtiment exact.' }); map.easeTo({ center: p, zoom: 17.3, pitch: 45, offset: [0, -innerHeight * .2] }); return R(LIEUX[0].precis); }
    const p = f.geometry.coordinates, ref = (pr(f).osm_type || '') + pr(f).osm_id; let B = [], P = []; try { ({ B, P } = lisOSM((await overpass(autour(p, 60))).elements)); } catch (e) { return R('Adresse trouvée, mais la forme des bâtiments ne répond pas. Réessaie dans une minute.'); }
    const rue = norm(pr(f).street || ''), D = B.map(x => ({ x, d: dedans(p, x.p[0]) ? 0 : bord(p, x.p[0]), a: aire(x.p[0]) })).sort((a, b) => a.d - b.d || a.a - b.a);
    const o = D.find(o => o.x.ref === ref) || (n && D.find(o => num(o.x.t['addr:housenumber']) === n && (!rue || norm(o.x.t['addr:street']) === rue))) || D.find(o => o.d <= 6);   // 6 m : le numéro est souvent posé sur la porte d’entrée
    const nom = pr(f).name && !/^\d/.test(pr(f).name) && /hotel|hostel|guest|apart|motel/.test(pr(f).osm_value || '') ? pr(f).name : LIEUX[0].nom;
    poseHotel(o && o.d > 0 ? centre(o.x.p[0]) : p, o && o.x, P, { adresse: q, nom, precis: o ? '✓ Bâtiment trouvé à cette adresse' : 'Adresse trouvée, mais aucun bâtiment à moins de 6 m : touche-le sur la carte.' }); fiche(LIEUX[0]); map.easeTo({ center: LIEUX[0].p, zoom: 17.3, pitch: 50, offset: [0, -innerHeight * .2] });
  } catch (e) { R('La recherche d’adresse ne répond pas. Réessaie, ou touche le bâtiment sur la carte.'); } }
async function parToucher(p) { choix = false; toast('Je cherche ce bâtiment…', 8000);
  try { const { B, P } = lisOSM((await overpass(autour(p, 25))).elements), o = B.map(x => ({ x, d: dedans(p, x.p[0]) ? 0 : bord(p, x.p[0]), a: aire(x.p[0]) })).filter(o => o.d <= 3).sort((a, b) => a.d - b.d || a.a - b.a)[0]; if (!o) { choix = true; return toast('Pas de bâtiment ici. Touche un peu plus au milieu.', 4000); }
    poseHotel(p, o.x, P, { precis: '✓ Bâtiment choisi par toi' }); toast('C’est noté : ce bâtiment est ton hôtel.'); fiche(LIEUX[0]); } catch (e) { toast('La forme des bâtiments ne répond pas. Réessaie dans une minute.'); } }

/* ───────── Légende de Vezoria ───────── */
function legende() { const n = k => LIEUX.filter(l => groupe(l) === k).length, L = [['yes', 'Gardées', COUL.yes], ['no', 'Écartées', COUL.no], ['mix', 'À discuter', COUL.mix], ...(n('tri') ? [['tri', 'À trier', COUL.tri]] : []), ['act', 'Activités payantes', COUL.todo], ['hotel', 'Ton hébergement', COUL.hotel]];
  $('leg').innerHTML = L.map(([k, t, c]) => `<button type="button" data-k="${k}" aria-pressed="${!CACHES.has(k)}"><i class="${k === 'act' ? 'ca' : k === 'hotel' ? 'an' : ''}" style="--c:${c}"></i><span>${t}</span><b>${n(k)}</b><em>${CACHES.has(k) ? '🙈' : '👁️'}</em></button>`).join('') + '<p>Activités et trajets : <b style="color:#c2410c">orange</b> = à réserver, <b style="color:#a16207">jaune</b> = réservé, <b style="color:#15803d">vert</b> = payé</p>';
  $('leg').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; CACHES.has(k) ? CACHES.delete(k) : CACHES.add(k); ranger('labo-caches-1', [...CACHES]); peindre(); }); }
$('b-leg').onclick = () => { $('leg').hidden = !$('leg').hidden; if (!$('leg').hidden) $('fiche').hidden = true; $('b-leg').setAttribute('aria-expanded', !$('leg').hidden); };

/* ───────── Objets 3D ───────── */
let OBJ = {}, rame = null, m3 = null; const charge3d = () => m3 || (m3 = import('./moteur3d.js?v=3').then(async m => { m.relie(map, cache); OBJ = m.OBJ; rame = m.rame; await pret; map.addLayer(m.couche3d); }).catch(e => { m3 = null; toast('La 3D n’a pas pu être chargée. Vérifie le réseau.'); throw e; }));
const cache = p => map.getZoom() < 6 && map.transform.isLocationOccluded && map.transform.isLocationOccluded(new maplibregl.LngLat(p[0], p[1]));

/* ───────── Animations ───────── */
const T4 = Math.PI * 4; let tour = 0, essai = false, passe = false; const stop = garde => { tour++; essai = false; passe = false; LEC.va = null; etiquette(null); liveOn++; if (LV) LV.ote(); map.stop(); if (garde !== true) $('fiche').hidden = true; for (const k in OBJ) OBJ[k].vu = false; $('modes').hidden = true; choix = false; sousSol(false); map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); for (const k of ['vol', 'trajet', 'trace']) map.getSource(k) && map.getSource(k).setData(vide); map.triggerRepaint(); };
const actif = b => { const c = document.body.classList, av = c.contains('simu'), si = b === 'b-simu'; c.toggle('simu', si); document.querySelectorAll('#bas button').forEach(x => x.classList.toggle('on', x.id === b)); if (av !== si) { vus.clear(); cible = null; if (map.getSource('bat')) peindre(); } };
// lecture : pause, vitesse, retour. k = où on en est dans le mouvement en cours (0 à 1) ; va = où on veut aller
const LEC = { pause: false, v: 1, k: 0, va: null, dit: null };
const anime = (ms, f, t) => new Promise(ok => { let k = 0, av = 0; const pas = n => { if (t !== tour) return ok(false); const dt = av ? Math.min(250, n - av) : 0; av = n; let bouge = !LEC.pause; if (LEC.va != null) { k = LEC.va; LEC.va = null; bouge = true; } else if (passe) { k = 1; passe = false; bouge = true; } else if (bouge) k = Math.min(1, k + dt * (essai ? 1 : LEC.v) / ms);
    if (bouge) { f(k); LEC.k = k; if (LEC.dit) LEC.dit(k); } k < 1 || LEC.pause && !bouge ? requestAnimationFrame(pas) : ok(true); }; requestAnimationFrame(pas); });
const vole = (o, t) => new Promise(ok => { map.flyTo({ ...o, duration: (o.duration || 2000) / (essai ? 1 : LEC.v) }); map.once('moveend', () => ok(t === tour)); });
// une étiquette suit le mouvement : on le voit de loin sans dessiner des géants
let pil = null, pilT = ''; const etiquette = p => { if (!pilT || !p) { if (pil) pil.remove(); return; } if (!pil) { const e = document.createElement('div'); e.className = 'pil'; pil = new maplibregl.Marker({ element: e, anchor: 'bottom', offset: [0, -34] }); } const e = pil.getElement(); if (e.innerHTML !== pilT) e.innerHTML = pilT; pil.setLngLat(p).addTo(map); };
const mpp = (z, lat) => 40075016 * Math.cos(lat * Math.PI / 180) / (512 * 2 ** z);
const rad = Math.PI / 180, cap = (a, b) => { const y = Math.sin((b[0] - a[0]) * rad) * Math.cos(b[1] * rad), x = Math.cos(a[1] * rad) * Math.sin(b[1] * rad) - Math.sin(a[1] * rad) * Math.cos(b[1] * rad) * Math.cos((b[0] - a[0]) * rad); return (Math.atan2(y, x) / rad + 360) % 360; };
const ecart = (a, b) => ((b - a + 540) % 360) - 180;
function arc(a, b) { const v = p => [Math.cos(p[1] * rad) * Math.cos(p[0] * rad), Math.cos(p[1] * rad) * Math.sin(p[0] * rad), Math.sin(p[1] * rad)], A = v(a), B = v(b), w = Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]);
  return t => { const i = Math.sin((1 - t) * w) / Math.sin(w), j = Math.sin(t * w) / Math.sin(w), c = A.map((x, n) => x * i + B[n] * j); return [Math.atan2(c[1], c[0]) / rad, Math.atan2(c[2], Math.hypot(c[0], c[1])) / rad]; }; }

async function vol(muet, a = [2.5479, 49.0097], b = [12.2389, 41.8003]) { stop(muet === true); const t = tour; actif(muet ? 'b-simu' : 'b-trajets'); essai = !muet; await charge3d(); if (t !== tour) return;
  const f = arc(a, b), x = OBJ.avion, o = OBJ.ombre, c0 = cap(a, f(.02)); Object.assign(x, { p: a, alt: 0, cap: c0, tangage: 0, roulis: 0 }); Object.assign(o, { p: a, cap: c0 });
  map.getSource('vol').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: Array.from({ length: 81 }, (_, i) => f(i / 80)) } });
  if (!await vole({ center: a, zoom: 8.6, pitch: 62, bearing: c0 - 50, duration: 3000 }, t)) return; x.vu = o.vu = true; mesure();
  const pente = k => Math.max(0, Math.min(1, k)), doux = k => k * k * (3 - 2 * k);
  if (!await anime(muet ? 11000 : 17000, k => { const e = doux(doux(k)) * .5 + doux(k) * .5, n = performance.now(), h = doux(pente(k / .3)) * doux(pente((1 - k) / .3)), z = 8.6 - 2.9 * doux(pente(k / .38)) * doux(pente((1 - k) / .38));
    x.p = o.p = f(e); x.cap = o.cap = e < .995 ? cap(x.p, f(e + .005)) : x.cap; x.roulis = Math.sin(k * T4) * .16 * h; x.tangage = .2 * (doux(pente(k / .12)) * doux(pente((.34 - k) / .14)) - .55 * doux(pente((k - .66) / .14)) * doux(pente((1 - k) / .1)));
    map.jumpTo({ center: x.p, zoom: z, pitch: 62 - 6 * h, bearing: c0 - 50 + 95 * doux(k) }); x.alt = h * 62 * 40075016 * Math.cos(x.p[1] * rad) / (512 * 2 ** z); o.o.userData.m.opacity = 1 - .45 * h; x.o.userData.anime(n, h); }, t)) return;
  if (!muet) finMesure('Avion'); return true; }
async function rome() { stop(); cible = null; peindre(); const t = tour; actif('b-rome'); const h = LIEUX[0].p; if (!await vole(TRIP.demo ? { center: [12.4786, 41.8984], zoom: innerWidth < 600 ? 15.25 : 16, pitch: 52, bearing: 48, duration: 3500 } : { center: h, zoom: 15.1, pitch: 50, bearing: 0, duration: 3000 }, t)) return; if (!lire('labo-vu')) { ranger('labo-vu', 1); toast('Touche un bâtiment colorié.'); } }
// change de ville : ses lieux, ses lignes, ses bâtiments
const poseLieux = () => { for (const l of LIEUX) { if (!l.el) { l.el = document.createElement('div'); l.el.className = 'pin'; l.el.innerHTML = `<i>${l.ic}</i>`; l.el.setAttribute('aria-label', l.nom); l.el.onclick = e => { e.stopPropagation(); fiche(l); }; l.mk = new maplibregl.Marker({ element: l.el }).setLngLat(l.p); } l.mk.addTo(map); } };
function ville(v) { if (v === VC) return; cible = null; for (const l of LIEUX) if (l.mk) l.mk.remove(); VC = v; VILLE = { nom: v.nom, p: v.p }; BT = null; tpPres = tpLigne = null; tpVoir = false; LIEUX.splice(0, LIEUX.length, ...lieuxDe(v)); tent = 0; poseLieux(); peindre(); dessineTP(); puces(); }
function puces() { const n = $('villes'); n.hidden = TRIP.villes.length < 2; document.body.classList.toggle('multi', !n.hidden); n.innerHTML = TRIP.villes.map((v, i) => `<button type="button" data-v="${i}" aria-pressed="${v === VC}">${esc(v.nom)}</button>`).join(''); n.querySelectorAll('button').forEach(b => b.onclick = () => { ville(TRIP.villes[+b.dataset.v]); rome(); }); const a = n.querySelector('[aria-pressed=true]'); if (a && !n.hidden) n.scrollTo({ left: a.offsetLeft - n.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' }); }

const etapes = () => LIEUX.filter(l => visible(l) && etat(l) !== 'no' && metres(l.p, VILLE.p) < 5000).slice(0, 9);
// chemin à pied d’un lieu à l’autre, gardé sur le téléphone ; rend aussi les traversées en bateau
async function aPied(P) { const k = 'labo-pas2-' + P.map(p => p.map(x => x.toFixed(4)).join()).join('_'), c = lire(k); if (c) return c; try { const R = await pietons(P); if (R.S.some(d => d.b) || R.m < 12000) ranger(k, R); return R; } catch (e) { return null; } }
async function chemin(E, doux) { if (doux) { const R = await aPied(E.map(l => l.p)); return R && R.L.length > 1 && !R.S.some(d => d.b) ? R.L : E.map(l => l.p); } const u = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/' + E.map(l => l.p.map(x => x.toFixed(5)).join(',')).join(';') + '?overview=full&geometries=geojson', k0 = doux ? 'labo-pas-' + E.map(l => l.p.map(x => x.toFixed(4)).join()).join('_') : 'labo-chemin-3', c = lire(k0); if (c && c.u === u) return c.L;
  try { const j = await (await fetch(u, { signal: AbortSignal.timeout(9000) })).json(), L = j.routes[0].geometry.coordinates; if (L.length > 2) { ranger(k0, { u, L }); return L; } } catch (e) {}
  if (!doux) toast('Itinéraire indisponible : balade en ligne droite.'); return E.map(l => l.p); }
async function marche() { stop(); const t = tour; actif('b-trajets'); essai = true; await charge3d(); if (t !== tour) return; const ET = etapes(); if (ET.length < 2) return toast('Affiche au moins deux lieux dans la légende.'); map.setPaintProperty('trace', 'line-color', '#2563eb'); const [L] = await Promise.all([chemin(ET), OBJ.marcheur.o.userData.charge().catch(() => toast('Le personnage n’a pas pu être chargé.'))]); if (t !== tour) return; const U = OBJ.marcheur.o.userData;
  const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + metres(L[i - 1], L[i])); const tot = D[D.length - 1], x = OBJ.marcheur;
  const a = d => { let i = 1; while (i < L.length - 1 && D[i] < d) i++; const k = Math.min(1, (d - D[i - 1]) / (D[i] - D[i - 1] || 1)); return { i, p: [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k] }; };
  // endroit du tracé le plus proche de chaque visite, dans l’ordre
  let j = 0; const E = ET.map(l => { let m = 1e9, w = j; for (let i = j; i < L.length; i++) { const q = metres(L[i], l.p); if (q < m - 1) { m = q; w = i; } } j = w; return { l, d: D[w] }; }); E[E.length - 1].d = tot;
  for (const l of LIEUX) vus.delete(l.id); peindre(); map.getSource('trace').setData(vide); Object.assign(x, { p: L[0], alt: 0, cap: cap(L[0], a(15).p), tangage: 0, roulis: 0 });
  if (!await vole({ center: L[0], zoom: 16.8, pitch: 60, bearing: x.cap, duration: 3000 }, t)) return; x.vu = true; x.px = 118; mesure();
  let d0 = 0, br = map.getBearing(), av = performance.now();
  for (const e of E) { hauteurs(); const long = e.d - d0; if (long > 1) { if (!await anime(long / 42 * 1000, k => { const d = d0 + long * k, q = a(d), n = performance.now(), dt = Math.min(.1, (n - av) / 1000); av = n;
      const c = cap(q.p, a(Math.min(tot, d + 6)).p); if (d < tot - 6) x.cap += ecart(x.cap, c) * Math.min(1, dt * 9); x.p = q.p; U.va('Walk'); U.temps(dt); const loin = cap(q.p, a(Math.min(tot, d + 90)).p); if (d < tot - 20) br += ecart(br, loin) * Math.min(1, dt * .7);
      map.getSource('trace').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [...L.slice(0, q.i), q.p] } }); map.jumpTo({ center: q.p, bearing: br, zoom: 16.8, pitch: 60 }); }, t)) return; d0 = e.d; }
    U.va(e.l.id === 'hotel' ? 'Idle_Neutral' : 'Wave'); if (e.l.type === 'visite') { vus.add(e.l.id); ranger('labo-vus', [...vus]); peindre(); } hauteurs(); if (e.l.id !== 'hotel') { toast(e.l.nom, 1400); } if (!await anime(e.l.id === 'hotel' ? 500 : 1900, () => { const n = performance.now(); U.temps(Math.min(.1, (n - av) / 1000)); av = n; map.triggerRepaint(); }, t)) return; av = performance.now(); }
  U.va('Idle_Neutral'); finMesure('Balade'); }

/* ───────── Trajets : voiture, taxi, bus, tram, métro, train ───────── */
const sousSol = v => { for (const l of ['bat-tous', 'toits', 'bat']) map.getLayer(l) && map.setPaintProperty(l, 'fill-extrusion-opacity', v ? .22 : l === 'bat' ? .96 : 1); };   // métro : la ville devient transparente
const ST = lire('labo-trajets-1') || {}, statut = t => ST[t.id] || t.s, km = m => m < 9950 ? (m / 1000).toFixed(1).replace('.', ',') : String(Math.round(m / 1000));
$('b-trajets').onclick = () => { const o = $('modes').hidden; $('fiche').hidden = true; $('modes').hidden = !o; };
$('modes').innerHTML = '<button type="button" data-e="vol"><span>✈️</span>Vol</button><button type="button" data-e="balade"><span>🚶</span>Balade</button>' + TRAJETS.map(t => `<button type="button" data-t="${t.id}"><span>${VEH[t.v].ic}</span>${VEH[t.v].nom}</button>`).join(''); $('modes').querySelector('[data-e=vol]').onclick = () => vol(); $('modes').querySelector('[data-e=balade]').onclick = marche; $('modes').querySelectorAll('[data-t]').forEach(b => b.onclick = () => trajet(TRAJETS.find(t => t.id === b.dataset.t)));
async function traceDe(t) { if (t.L) return { L: t.L }; const p = t.id === 'taxi' ? [t.p[0], LIEUX[0].p] : t.p, cle = 'labo-trajet-1-' + t.id, c = lire(cle), k = JSON.stringify(p); if (c && c.k === k) return c.R; const R = await trace(t, p); if (!R.simple) ranger(cle, { k, R }); return R; }
async function trajet(t) { stop(!!t.muet); const n = tour, V = VEH[t.v]; if (!t.muet) { actif('b-trajets'); essai = true; toast(`${V.ic} Je cherche le vrai tracé…`, 20000); }
  let R, W; try { [R, W] = await Promise.all([traceDe(t), charge3d().then(() => rame(t.v))]); } catch (e) { return toast('Le véhicule n’a pas pu être chargé.'); } if (n !== tour) return;
  const L = R.L, D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + metres(L[i - 1], L[i])); const tot = D[D.length - 1];
  const ou = d => { d = Math.max(0, Math.min(tot, d)); let a = 1, b = L.length - 1; while (a < b) { const m = (a + b) >> 1; D[m] < d ? a = m + 1 : b = m; } const k = (d - D[a - 1]) / (D[a] - D[a - 1] || 1); return { i: a, p: [L[a - 1][0] + (L[a][0] - L[a - 1][0]) * k, L[a - 1][1] + (L[a][1] - L[a - 1][1]) * k] }; };
  const carte = () => { ouvre(`<h2>${V.ic} ${esc(t.nom)}</h2><p>${V.nom} · ${km(tot)} km${R.simple ? ' · tracé simplifié, le vrai n’a pas été trouvé' : ''}</p>${t.c ? '<button class="act clair" type="button" id="t-r">Retour aux transports</button>' : pastilles(STATUT, statut(t))}`).querySelectorAll('[data-s]').forEach(b => b.onclick = () => { ST[t.id] = b.dataset.s; ranger('labo-trajets-1', ST); teinte(); carte(); }); if ($('t-r')) $('t-r').onclick = transports; }, teinte = () => { for (const l of ['trajet', 'trace']) map.setPaintProperty(l, 'line-color', t.c || COUL[statut(t)] || '#2563eb'); };
  if (!t.muet) { $('toast').classList.remove('on'); carte(); } else t.muet(tot); teinte(); sousSol(!!V.sous); map.getSource('trajet').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: L } });
  const lat = Math.cos(L[0][1] * rad), zoomPour = m => Math.log2(40075016 * lat / (512 * m)), zp = V.sous || V.rail ? 16.7 : 17.7, zc = Math.max(7.5, Math.min(zp, zoomPour(tot / 4.5 / innerHeight))), secs = t.secs || Math.max(12, Math.min(24, 10 + Math.log2(tot / 1000 + 1) * 2)), nat = V.rame.reduce((s, r) => s + r[1], 0), taille3 = z => Math.min(V.ppm, Math.max(V.ex / mpp(z, L[0][1]), V.mini / nat)), S = W.map((w, i) => { const x = OBJ['w' + i]; x.o.clear(); x.o.add(w.g); Object.assign(x, { px: V.ppm, p: L[0], alt: 0, tangage: 0, roulis: 0, l: w.l }); return x; });
  // attelage : chaque wagon commence exactement là où finit le précédent. Le tracé est prolongé tout droit avant le départ, et adouci selon la taille de la rame (dessinée plus grande que nature).
  const cote = (a, b, m) => { const q = metres(a, b) || 1; return [a[0] + (a[0] - b[0]) / q * m, a[1] + (a[1] - b[1]) / q * m]; }, dir0 = ou(Math.min(tot, 80)).p, dir1 = ou(Math.max(0, tot - 80)).p;
  const brut = d => d < 0 ? cote(L[0], dir0, -d) : d > tot ? cote(L[L.length - 1], dir1, d - tot) : ou(d).p;
  const voie = (d, w) => { if (S.length < 2) return brut(d); let x = 0, y = 0, n = 0; for (let k = -4; k <= 4; k++) { const g = 5 - Math.abs(k), q = brut(d + k * w / 4); x += q[0] * g; y += q[1] * g; n += g; } return [x / n, y / n]; };
  const place = (d, z) => { const ec = taille3(z), e = ec * mpp(z, L[0][1]), w = S[0].l * e * .75; for (const x of S) x.px = ec; let s = d, a = voie(s, w); for (const x of S) { const l = x.l * e; let t = s - l, b = voie(t, w); for (let i = 0; i < 8; i++) { const m = l - metres(a, b); if (Math.abs(m) < l * .004) break; t -= m; b = voie(t, w); } x.vu = true; x.p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (metres(a, b) > .5) x.cap = cap(b, a); a = b; s = t; } };
  const doux = k => k * k * (3 - 2 * k), pente = k => Math.max(0, Math.min(1, k)), vise = (d, z) => { const e = 40075016 * lat / (512 * 2 ** z); return cap(ou(d - e * 60).p, ou(Math.min(tot, d + e * 260)).p); };
  let br = vise(0, zp) - 32; if (!await vole({ center: L[0], zoom: zp, pitch: 58, bearing: br, padding: { top: 60, bottom: t.muet ? Math.round(innerHeight * .4) : 230, left: 0, right: 0 }, duration: 2600 }, n)) return; mesure(); let av = performance.now();
  if (!await anime(secs * 1000, k => { const now = performance.now(), dt = Math.min(.1, (now - av) / 1000); av = now; const h = doux(pente(k / .2)) * doux(pente((1 - k) / .2)), z = zp + (zc - zp) * h;
    // la vitesse à l’écran reste régulière : on avance plus vite quand la vue est large
    const d = tot * avance(k, zp - zc); place(d, z); const q = ou(d); if (d < tot * .995) br += ecart(br, vise(d, z) - 32) * Math.min(1, dt * 1.1);
    map.getSource('trace').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [...L.slice(0, q.i), q.p] } }); map.jumpTo({ center: S[0].p, zoom: z, pitch: 58, bearing: br }); if (t.muet) etiquette(S[0].p); }, n)) return;
  if (!t.muet) finMesure(V.nom); return true; }
const AV = {}; function avance(k, dz) { const c = dz.toFixed(2); if (!AV[c]) { const doux = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, T = [0]; for (let i = 1; i <= 400; i++) { const x = (i - .5) / 400; T.push(T[i - 1] + 2 ** (dz * doux(x / .2) * doux((1 - x) / .2)) * Math.min(1, x / .06, (1 - x) / .06)); } AV[c] = T.map(v => v / T[400]); } const i = Math.min(399, Math.floor(k * 400)), f = k * 400 - i; return AV[c][i] + (AV[c][i + 1] - AV[c][i]) * f; }

/* ───────── Lignes de transport public ───────── */
const MOYEN = { metro: 'metro', tram: 'tram', train: 'train', bus: 'bus', bateau: 'bateau' }; let BT = null, tpVoir = false, tpLigne = null, tpPres = null; const tpF = new Set(['metro', 'tram', 'train', 'bateau']);
const chargeTP = async neuf => { if (BT && !neuf) return BT; const v = VILLE, g = !neuf && await tpGarde(v), b = (g && (g.bac || !navigator.onLine) && g) || await construis(v, LIEUX.filter(l => etat(l) !== 'no' && metres(l.p, v.p) < 12000).slice(0, 14).map(l => l.p)).catch(e => { if (g) return g; throw e; }); if (v === VILLE) BT = b; return b; };
function dessineTP() { const F = [], A = new Map(); if (BT && tpPres) { for (const l of tpPres.L) for (const d of l.D) { F.push({ type: 'Feature', properties: { c: l.c, on: 1, o: l.t === 'metro' ? 9 : 1 }, geometry: { type: 'MultiLineString', coordinates: d.g } }); for (const s of d.s) if (metres([s[1], s[2]], tpPres.p) < 900) A.set(s[0], { type: 'Feature', properties: { n: s[0], c: l.c }, geometry: { type: 'Point', coordinates: [s[1], s[2]] } }); } } else if (BT && tpVoir) BT.L.forEach((l, o) => { if (tpLigne ? tpLigne !== l && l.t === 'bus' : !tpF.has(l.t)) return; if (!tpF.has(l.t) && tpLigne !== l) return; const on = !tpLigne ? 1 : tpLigne === l ? 2 : 0; for (const d of l.D) { F.push({ type: 'Feature', properties: { c: l.c, on, o: on * 1000 + (l.t === 'metro' ? 500 : 0) - o }, geometry: { type: 'MultiLineString', coordinates: d.g } }); if (on && (on === 2 || l.t !== 'bus')) for (const s of d.s) A.set(s[0] + '|' + l.c + (on === 2 ? '' : l.t), { type: 'Feature', properties: { n: s[0], c: l.c }, geometry: { type: 'Point', coordinates: [s[1], s[2]] } }); } });
  map.getSource('tp').setData({ type: 'FeatureCollection', features: F }); map.getSource('tp-a').setData({ type: 'FeatureCollection', features: [...A.values()] }); $('b-tp').classList.toggle('on', tpVoir); }
const clair = c => { const h = c.length === 4 ? c.replace(/[0-9a-f]/gi, x => x + x) : c, v = parseInt(h.slice(1), 16); return (v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11 > 150; }, badge = l => `<span class="lg" style="background:${l.c};color:${clair(l.c) ? '#14213d' : '#fff'}">${esc(l.ref)}</span>`;
async function transports() { stop(); actif(''); tpPres = null; tpVoir = true; if (!BT) { const e = ouvre(`<h2>🚇 Transports · ${esc(VILLE.nom)}</h2><p>Je rassemble les lignes et les arrêts. La première fois, ça peut prendre une minute.</p>`); try { await chargeTP(); } catch (x) { tpVoir = false; dessineTP(); if (!e.hidden) ouvre(`<h2>🚇 Transports · ${esc(VILLE.nom)}</h2><p>Les lignes n’ont pas pu être chargées. Réessaie dans une minute.</p>`); return; } }
  tpLigne = null; panneauTP(); if (map.getZoom() < 10.5 || metres(map.getCenter().toArray(), VILLE.p) > 15000) map.flyTo({ center: VILLE.p, zoom: 12.3, pitch: 0, bearing: 0, duration: 2500 }); }
function panneauTP() { dessineTP(); const nb = k => BT.L.filter(l => l.t === k).length, V = BT.L.filter(l => tpF.has(l.t)), opt = i => LIEUX.filter(visible).map((l, k) => `<option value="${l.id}" ${k === i ? 'selected' : ''}>${esc(l.nom)}</option>`).join('');
  const e = ouvre(`<h2>🚇 Transports · ${esc(VILLE.nom)}</h2><div class="puces">${Object.entries(TP).filter(([k]) => nb(k)).map(([k, v]) => `<button type="button" data-f="${k}" aria-pressed="${tpF.has(k)}">${v[0]} ${v[1]} <b>${nb(k)}</b></button>`).join('')}</div><div class="lignes">${V.map(l => `<button type="button" data-l="${BT.L.indexOf(l)}" aria-label="${esc(TP[l.t][1] + ' ' + l.ref)}">${badge(l)}</button>`).join('')}</div>
    <form id="iti"><label>De<select id="i-a">${opt(0)}</select></label><label>À<select id="i-b">${opt(LIEUX.filter(visible).length - 1)}</select></label><button class="act" type="submit">Trouver une ligne</button></form><p class="petit">Bus : lignes à moins de 300 m de tes lieux. ${BT.incomplet ? 'Certaines lignes manquent. ' : ''}Mis à jour le ${esc(BT.date)} · ${Math.round(BT.poids / 1000)} Ko. <button type="button" class="lien" id="t-m">Mettre à jour</button> <button type="button" class="lien" id="t-c">Cacher les lignes</button></p>`);
  e.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const k = b.dataset.f; tpF.has(k) ? tpF.delete(k) : tpF.add(k); panneauTP(); }); e.querySelectorAll('[data-l]').forEach(b => b.onclick = () => uneLigne(BT.L[+b.dataset.l]));
  $('t-c').onclick = () => { tpVoir = false; tpLigne = null; dessineTP(); e.hidden = true; }; $('t-m').onclick = async () => { $('t-m').textContent = 'En cours…'; try { await chargeTP(true); panneauTP(); toast('Lignes à jour.'); } catch (x) { toast('Pas de réponse : je garde les lignes actuelles.'); BT = BT || await tpGarde(VILLE); panneauTP(); } };
  $('iti').onsubmit = ev => { ev.preventDefault(); itineraire(LIEUX.find(l => l.id === $('i-a').value), LIEUX.find(l => l.id === $('i-b').value)); }; }
function uneLigne(l) { tpLigne = l; dessineTP(); const D = l.D.reduce((m, d) => d.s.length > m.s.length ? d : m), G = l.D.flatMap(d => d.g.flat()), x = G.map(p => p[0]), y = G.map(p => p[1]); map.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: { top: 130, bottom: 380, left: 30, right: 30 }, pitch: 0, bearing: 0, duration: 1500, maxZoom: 15 });
  const v = MOYEN[l.t], e = ouvre(`<h2>${badge(l)} ${TP[l.t][1]}</h2><p>${esc(D.de)} → ${esc(D.a)}${l.op ? ' · ' + esc(l.op) : ''}</p><ol class="arrets">${D.s.map(s => `<li>${esc(s[0])}</li>`).join('') || '<li>Arrêts inconnus</li>'}</ol>${v && D.s.length > 1 ? '<button class="act" type="button" id="l-v">Voir rouler</button>' : ''}<button class="act clair" type="button" id="l-r">Toutes les lignes</button>`);
  $('l-r').onclick = () => { tpLigne = null; panneauTP(); }; if ($('l-v')) $('l-v').onclick = () => trajet({ id: 'tp-' + l.t + l.ref, v, nom: `${TP[l.t][1]} ${l.ref} · ${D.de} → ${D.a}`, c: l.c, L: D.g.reduce((m, g) => g.length > m.length ? g : m) }); }
function itineraire(a, b) { if (a === b) return toast('Choisis deux lieux différents.'); const { pied, R } = trouve(BT, a.p, b.p), n = R.filter(r => r.min < pied * 1.6);
  const e = ouvre(`<h2>${esc(a.nom)} → ${esc(b.nom)}</h2><p>Durées estimées, sans les horaires : vérifie avant de partir.</p><div class="iti">${n.map((r, i) => `<button type="button" data-r="${i}"><b>${Math.round(r.min)} min</b><span>${r.E.map(x => `${TP[x.l.t][0]} ${badge(x.l)} ${esc(x.d.s[x.i][0])} → ${esc(x.d.s[x.k][0])} · ${x.k - x.i} arrêt${x.k - x.i > 1 ? 's' : ''}`).join('<br>')}<small>${Math.round(r.pied * 1.25 / 10) * 10} m à pied</small></span></button>`).join('')}<div class="ap"><b>${Math.round(pied)} min</b><span>🚶 Tout à pied</span></div></div><button class="act clair" type="button" id="i-r">Retour aux lignes</button>`);
  $('i-r').onclick = panneauTP; e.querySelectorAll('[data-r]').forEach(x => x.onclick = () => voirIti(n[+x.dataset.r], a, b)); }
async function voirIti(r) { for (const x of r.E) { const v = MOYEN[x.l.t]; if (!v) { uneLigne(x.l); return; } tpLigne = x.l; dessineTP(); const ok = await trajet({ id: 'tp-' + x.l.t + x.l.ref, v, nom: `${TP[x.l.t][1]} ${x.l.ref} · ${x.d.s[x.i][0]} → ${x.d.s[x.k][0]}`, c: x.l.c, L: portion(x.d, x.i, x.k) }); if (!ok) return; await attendre(900); } }
$('b-opt').onclick = () => { const o = document.body.classList.toggle('opt'); $('b-opt').setAttribute('aria-expanded', o); if (!o) $('leg').hidden = true; };
$('b-tp').onclick = () => tpVoir && !$('fiche').hidden && !BT ? 0 : transports();

// calque « lignes autour » : seulement celles qui ont un arrêt près de l’étape. Réglage oui/non gardé sur le téléphone.
let calqueOui = lire('labo-calque') !== 0; function calque(p, utiles) { const L = p && calqueOui && BT ? new Set(utiles || arrets(BT, p).flatMap(a => [...a.L])) : null; tpPres = L && L.size ? { p, L } : null; if (!p) { tpVoir = false; tpLigne = null; } dessineTP(); return tpPres; }

/* ───────── Simuler mon voyage (chargé à la demande) ───────── */
let SIM = null; async function simuler() { stop(); actif('b-simu'); calque(null); if (!SIM) { const m = await import('./simu.js?v=7').catch(() => toast('La simulation n’a pas pu être chargée.')); if (!m) return;
    SIM = m.simulation({ map, $, esc, voyage: TRIP, COUL, VEH, hotelDe, va: async (v, p) => { ville(v); if (p && (map.getZoom() < 12 || metres(map.getCenter().toArray(), p) > 15000)) map.flyTo({ center: p, zoom: 15.4, pitch: 45, padding: { top: 60, bottom: Math.round(innerHeight * .4), left: 0, right: 0 }, duration: 1800 }); }, ville: async (n, p) => { const q = norm(n.replace(/\(.*?\)/g, '')); if (!q) return null; const L = VILLES.filter(v => v.q.includes(' ' + q)).sort((a, b) => (b.pop > 1e5) - (a.pop > 1e5) || metres(a.p, p) - metres(b.p, p)); return L.length ? L[0].p : null; }, importe: importeVoyage, demo: () => { try { localStorage.removeItem('labo-voyage-perso'); localStorage.removeItem('labo-simu-' + TRIP.id); } catch (e) {} location.reload(); }, ouvre, toast, lire, ranger, badge, etat, payant, STATUT, MOYEN, calque, stop: () => { LEC.pause = false; LEC.dit = null; stop(); actif('b-simu'); }, passe: () => { LEC.pause = false; passe = true; map.stop(); }, LEC, pil: h => { pilT = h || ''; },
      // tourne doucement autour du lieu pendant la visite
      autour: async (p, ms) => { const t = tour; map.getSource('trajet').setData(vide); if (!await vole({ center: p, zoom: 16.9, pitch: 60, bearing: map.getBearing(), padding: { top: 60, bottom: Math.round(innerHeight * .4), left: 0, right: 0 }, duration: 1200 }, t)) return false; const b0 = map.getBearing(); let av = performance.now(); return anime(ms, k => { const n = performance.now(); for (const g of GR) if (OBJ[g] && OBJ[g].vu) OBJ[g].o.userData.temps(Math.min(.1, (n - av) / 1000)); av = n; map.jumpTo({ bearing: b0 + 70 * k }); }, t); }, vol, trajet: async t => { const ok = await trajet(t); return ok; }, lignes: () => chargeTP().catch(() => null), villeEnCours: () => VILLE.nom,
      garde: async (k, f) => { const c = lire('labo-t-' + k); if (c) return c; const R = await f(); if (!R.simple) ranger('labo-t-' + k, R); return R; }, chemin: P => chemin(P.map(p => ({ p })), true), groupe: marcheurs, aPied, cible(l) { cible = l ? l.id : null; peindre(); }, arrive(l) { vus.add(l.id); peindre(); }, debut() { vus.clear(); peindre(); },
      // montre d’un coup tous les lieux de la journée
      vue(P) { if (!P.length) return; cible = '-'; peindre(); map.getSource('trajet').setData(vide); map.getSource('trace').setData(vide); const X = P.map(p => p[0]), Y = P.map(p => p[1]); map.fitBounds([[Math.min(...X), Math.min(...Y)], [Math.max(...X), Math.max(...Y)]], { padding: { top: 70, bottom: Math.round(innerHeight * .52) + 105, left: 40, right: 40 }, pitch: 40, bearing: 0, maxZoom: 16.2, duration: 1500 }); }, pause: ms => { const t = tour; let av = performance.now(); return anime(ms, () => { const n = performance.now(); for (const k of GR) if (OBJ[k] && OBJ[k].vu) OBJ[k].o.userData.temps(Math.min(.1, (n - av) / 1000)); av = n; map.triggerRepaint(); }, t); } }); } SIM.accueil(); }
const GR = ['marcheur', 'amie', 'ami'];
async function importeVoyage(f) { toast('Je lis ton voyage…', 8000); try { const v = await importe(f); localStorage.setItem('labo-voyage-perso', JSON.stringify(v)); toast(`✓ ${v.titre} : ${v.villes.length} villes`); setTimeout(() => location.reload(), 900); } catch (e) { console.warn(e); toast('Ce fichier n’a pas pu être lu. Il faut l’export .zip d’un voyage Vezoria.', 6000); } }
// n personnes avancent ensemble : côte à côte, jamais l’une sur l’autre, chacune avec son propre pas
async function marcheurs(L, Q, ms) { stop(true); actif('b-simu'); const t = tour; await charge3d(); const n = Q.length, X = Q.map(i => OBJ[GR[i]]); try { await Promise.all(X.map(x => x.o.userData.charge())); } catch (e) { toast('Les personnages n’ont pas pu être chargés.'); } if (t !== tour) return false;
  const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + metres(L[i - 1], L[i])); const tot = D[D.length - 1] || 1, ou = d => { d = Math.max(0, Math.min(tot, d)); let i = 1; while (i < L.length - 1 && D[i] < d) i++; const k = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return { i, p: [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k] }; };
  const Z0 = tot > 1800 ? 17.1 : tot > 700 ? 17.6 : 18, px1 = Math.max(30, 5.2 / mpp(Z0, L[0][1])), m1 = px1 * mpp(Z0, L[0][1]); X.forEach(x => { x.px = px1; }); ms = ms || Math.max(4500, Math.min(26000, tot / (190 * mpp(Z0, L[0][1])) * 1000)); const place = (p, c) => X.forEach((x, i) => { const e = (i - (n - 1) / 2) * m1 * .5, r = i === 2 ? -m1 * .3 : 0, a = (c + 90) * rad, b = c * rad; x.p = [p[0] + (Math.sin(a) * e + Math.sin(b) * r) / (M * Math.cos(p[1] * rad)), p[1] + (Math.cos(a) * e + Math.cos(b) * r) / M]; x.cap = c; x.alt = 0; });
  let c = cap(L[0], ou(Math.min(tot, 25)).p), br = c; map.setPaintProperty('trace', 'line-color', '#2563eb'); map.getSource('trajet').setData(vide); place(L[0], c); X.forEach(x => { x.vu = true; x.o.userData.va('Idle_Neutral'); }); if (!await vole({ center: L[0], zoom: Z0, pitch: 58, bearing: br, padding: { top: 60, bottom: Math.round(innerHeight * .4), left: 0, right: 0 }, duration: 1300 }, t)) return false; let av = performance.now(), im = 0;
  if (!await anime(ms, k => { const e = k * k * (3 - 2 * k) * .35 + k * .65, q = ou(tot * e), now = performance.now(), dt = Math.min(.1, (now - av) / 1000); av = now; if (e < .99) { c += ecart(c, cap(q.p, ou(tot * e + 8).p)) * Math.min(1, dt * 8); br += ecart(br, cap(q.p, ou(tot * e + 90).p)) * Math.min(1, dt); } place(q.p, c); X.forEach((x, i) => { x.o.userData.va('Walk'); x.o.userData.temps(dt * (1 + (i - 1) * .04)); });
    if (im++ % 4 === 0 || k === 1) map.getSource('trace').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [...L.slice(0, q.i), q.p] } }); map.jumpTo({ center: q.p, zoom: Z0, pitch: 58, bearing: br }); etiquette(q.p); }, t)) return false; X.forEach((x, i) => x.o.userData.va(i ? 'Idle_Neutral' : 'Wave')); return true; }
$('b-simu').onclick = simuler;

/* ───────── En direct (essai) : personnages en images, aucune 3D ───────── */
let LV = null, liveOn = 0;
async function direct() { stop(); actif('b-live'); LV = LV || gens(map); const moi = ++liveOn, H = LIEUX[0].p, V = LIEUX.filter(l => l.type !== 'hotel' && etat(l) !== 'no' && metres(l.p, H) < 6000).sort((a, b) => metres(a.p, H) - metres(b.p, H)), but = V.find(l => metres(l.p, H) > 250) || V[0]; if (!but) return toast('Garde au moins une visite dans cette ville.'); const autre = V.find(l => l !== but && metres(l.p, but.p) > 300) || LIEUX[0], per = (lire('labo-simu-' + TRIP.id) || {}).perso || TRIP.gens.map((_, i) => i), G = TRIP.gens.slice(0, 3);
  LV.met(G.map((g, k) => ({ i: k, perso: per[k] ?? k, nom: g.nom, c: g.c, p: k ? autre.p : H }))); const bx = [H, autre.p, but.p], X = bx.map(p => p[0]), Y = bx.map(p => p[1]); map.fitBounds([[Math.min(...X), Math.min(...Y)], [Math.max(...X), Math.max(...Y)]], { padding: { top: TRIP.villes.length > 1 ? 230 : 180, bottom: innerHeight * .42, left: 40, right: 60 }, pitch: 40, bearing: 0, maxZoom: 15.8, duration: 1800 }); panneauLive(but); chargeTP().then(() => { if (moi === liveOn) panneauLive(but); }).catch(() => {});
  const [A, B] = await Promise.all([chemin([{ p: H }, { p: but.p }], true), chemin([{ p: autre.p }, { p: but.p }], true)]), sur = (L, k) => { const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + metres(L[i - 1], L[i])); const d = D[D.length - 1] * Math.max(0, Math.min(1, k)); let i = 1; while (i < L.length - 1 && D[i] < d) i++; const q = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * q, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * q]; };
  if (moi !== liveOn) return; const t0 = performance.now(); const pas = n => { if (moi !== liveOn) return; const x = (n - t0) / 1000 % 26, k = x < 10 ? x / 10 : x < 16 ? 1 : (26 - x) / 10; G.forEach((_, g) => LV.bouge(g, sur(g ? B : A, k))); requestAnimationFrame(pas); }; requestAnimationFrame(pas); }
// les lignes d’un arrêt, rangées par type ; celles de nuit à la fin
const lignesDe = L => { const nuit = l => /^n\d/i.test(l.ref), G = {}; for (const l of L) (G[nuit(l) ? '🌙' : TP[l.t][0]] = G[nuit(l) ? '🌙' : TP[l.t][0]] || []).push(l); return Object.entries(G).sort((a, b) => (a[0] === '🌙') - (b[0] === '🌙')).map(([k, l]) => `<span class="grp">${k} ${l.map(badge).join(' ')}</span>`).join(''); };
let toutes = false; function panneauLive(but) { const moi = LIEUX[0].p, d = metres(moi, but.p) * 1.3, pied = d / 72, R = BT ? trouve(BT, moi, but.p).R.filter(r => r.min < pied * 1.1 && !r.E.some(x => /^n\d/i.test(x.l.ref))).slice(0, 2) : [], U = R.flatMap(r => r.E.map(x => x.l)); if (toutes || !U.length) calque(but.p, toutes ? null : []); else calque(but.p, U); const A = toutes ? arrets(BT, but.p).slice(0, 5) : [];
  const e = ouvre(`<h2>📍 ${but.ic} ${esc(but.nom)}</h2><div class="iti">${R.map(r => `<div class="ap"><b>${Math.round(r.min)} min</b><span>${r.E.map(x => `${TP[x.l.t][0]} ${badge(x.l)} Monte à <strong>${esc(x.d.s[x.i][0])}</strong>, descends à <strong>${esc(x.d.s[x.k][0])}</strong>`).join('<br>')}<small>${Math.round(metres(moi, [r.E[0].d.s[r.E[0].i][1], r.E[0].d.s[r.E[0].i][2]]) * 1.25 / 10) * 10} m à pied jusqu’à l’arrêt</small></span></div>`).join('')}<div class="ap"><b>${Math.max(1, Math.round(pied))} min</b><span>🚶 À pied<small>${d < 950 ? Math.round(d / 50) * 50 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km'}</small></span></div></div>
    <button type="button" class="bascule" id="v-c" aria-pressed="${calqueOui}"><span>🚇 Lignes sur la carte</span><i></i></button>${calqueOui ? `<button type="button" class="bascule" id="v-t" aria-pressed="${toutes}"><span>Toutes les lignes autour de l’étape</span><i></i></button>` : ''}${!BT ? '<p>Je charge les lignes…</p>' : ''}${calqueOui && A.length ? `<div class="iti">${A.map(a => `<div class="ap"><b>${Math.round(a.m / 10) * 10} m</b><span>${esc(a.nom)}<br>${lignesDe(a.L)}</span></div>`).join('')}</div>` : ''}<p class="petit">Durées estimées, sans les horaires. Essai avec de fausses positions : ${TRIP.gens.slice(0, 3).map(g => esc(g.nom)).join(' et ')} se retrouvent au même endroit.</p>`);
  e.className = 'bas'; $('v-c').onclick = () => { calqueOui = !calqueOui; ranger('labo-calque', calqueOui ? 1 : 0); panneauLive(but); }; if ($('v-t')) $('v-t').onclick = () => { toutes = !toutes; panneauLive(but); }; }
$('b-live').onclick = direct;

/* ───────── Hors ligne : télécharger mon voyage ───────── */
const mo = n => (n / 1e6).toFixed(1).replace('.', ',') + ' Mo'; let dl = null;
function besoin() { const V = TRIP.villes, vols = TRIP.demo ? [arc([2.5479, 49.0097], [12.2389, 41.8003])] : V.slice(1).map((v, i) => arc(V[i].p, v.p)), dens = L => { const O = []; for (let i = 1; i < L.length; i++) { const n = Math.max(1, Math.ceil(metres(L[i - 1], L[i]) / 6000)); for (let k = 0; k < n; k++) O.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k / n, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k / n]); } O.push(L[L.length - 1]); return O; };
  const T = (TRIP.demo ? TRAJETS : []).map(t => { const c = lire('labo-trajet-1-' + t.id); return dens(c ? c.R.L : t.p); }); return liste([VILLE.p], T, vols.map(vol => Array.from({ length: 40 }, (_, i) => vol(i / 39)))); }
async function horsLigne() { const F = lire('labo-dl-' + VILLE.nom), N = besoin(), n = N.P.length + N.S.length + N.T.length, t = F && !dl ? await taille() : null;
  const e = ouvre(`<h2>⬇️ Télécharger mon voyage</h2>${!('serviceWorker' in navigator) || !window.caches ? '<p>Ce navigateur ne permet pas de garder des cartes hors ligne.</p>' : dl ? '<p>Téléchargement en cours. Laisse la page ouverte.</p>' : F ? `<p>${F.manque ? `Il manque ${F.manque} morceaux. Relance pour compléter.` : `✓ ${esc(VILLE.nom)} : prêt hors ligne · ${mo(t.octets)} · le ${esc(F.date)}`}</p>` : `<p>${esc(VILLE.nom)} avec son plan et son satellite, tes bâtiments, les lignes de transport${TRIP.demo ? ', les 6 trajets, le vol' : ''} et le globe.${TRIP.villes.length > 1 ? ' Une ville à la fois : change de ville en haut pour les autres.' : ''} ${n} morceaux de carte. Fais-le plutôt en Wi-Fi.</p>`}<div id="barre" ${dl ? '' : 'hidden'}><i></i></div><p id="d-e" role="status"></p>${dl ? '<button class="act clair" type="button" id="d-s">Arrêter</button>' : `<button class="act" type="button" id="d-g">${F ? (F.manque ? 'Compléter' : 'Mettre à jour') : 'Télécharger'}</button>${F ? '<button class="act clair" type="button" id="d-x">Effacer du téléphone</button>' : ''}`}`);
  if ($('d-g')) $('d-g').onclick = () => lanceDl(F && !F.manque); if ($('d-s')) $('d-s').onclick = () => dl.abort(); if ($('d-x')) $('d-x').onclick = async () => { await efface(); ranger('labo-dl-' + VILLE.nom, null); horsLigne(); toast('Cartes effacées du téléphone.'); }; return e; }
async function lanceDl(neuf) { dl = new AbortController(); await horsLigne(); const dis = t => { const x = $('d-e'); if (x) x.textContent = t; };
  try { if (neuf && TRIP.villes.length < 2) await efface(); dis('Trajets et bâtiments…'); for (const t of TRIP.demo ? TRAJETS : []) { if (dl.signal.aborted) throw new DOMException('', 'AbortError'); await traceDe(t).catch(() => {}); } await chemin(etapes()).catch(() => {}); for (let i = 0; i < 6 && LIEUX.some(l => !FORMES[l.id] && visible(l)); i++) await chercheOSM().catch(() => {}); dis('Lignes de transport…'); await chargeTP(neuf).catch(() => {}); await navigator.serviceWorker.ready;
    const R = await telecharge(besoin(), terreGarde, (k, n, o) => { const b = document.querySelector('#barre i'); if (b) b.style.width = k / n * 100 + '%'; dis(`${Math.round(k / n * 100)} % · ${mo(o)}`); }, dl.signal); ranger('labo-dl-' + VILLE.nom, { date: new Date().toLocaleDateString('fr-FR'), manque: R.manque }); dl = null; tete = null; if (!$('fiche').hidden) horsLigne(); toast(R.manque ? `Il manque ${R.manque} morceaux : relance pour compléter.` : `✓ ${VILLE.nom} : c’est prêt. Passe en mode avion et essaie.`, 6000);
  } catch (e) { const a = e.name === 'AbortError'; dl = null; if (!a) console.warn(e); await horsLigne(); dis(a ? 'Arrêté. Ce qui est déjà pris est gardé.' : 'Le téléchargement s’est coupé. Relance : il reprendra où il en était.'); } }
$('b-dl').onclick = horsLigne; const etatReseau = () => { $('b-dl').textContent = navigator.onLine ? 'Hors ligne' : '✈️ Sans réseau'; }; addEventListener('online', etatReseau); addEventListener('offline', () => { etatReseau(); toast('Sans réseau : la carte utilise ce que tu as téléchargé.', 4500); }); etatReseau();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(e => console.warn('hors ligne indisponible', e));

/* ───────── Fluidité : images par seconde affichées en haut à gauche ───────── */
let n = 0, t0 = performance.now(), debut = 0, total = 0; const mesure = () => { debut = performance.now(); total = 0; }, finMesure = q => { const f = Math.round(total / (performance.now() - debut) * 1000); toast(`${q} : ${f} images par seconde en moyenne`, 6000); };
(function boucle(x) { n++; total++; if (x - t0 > 1000) { $('fps').textContent = Math.round(n * 1000 / (x - t0)) + ' img/s'; n = 0; t0 = x; } requestAnimationFrame(boucle); })(performance.now());

/* ───────── Boutons ───────── */
$('b-globe').onclick = () => { stop(); actif('b-globe'); map.flyTo({ ...LOIN, duration: 3000 }); }; $('b-rome').onclick = rome; 
let sat = false, ratés = 0, photo = false; const ROUTES = ['chemin', 'rue', 'rail', 'avenue', 'grande', 'autoroute'], ZR = { chemin: 14, rue: 12, rail: 9, avenue: 9, grande: 8.6, autoroute: 8.2 };
// photo = vraie photo aérienne disponible ici : on la garde jusqu’au plus près, avec seulement les noms et les bâtiments du voyage. Sinon, de très près, la carte passe en plan.
function couches() { const pr = sat && photo; for (const l of ['sat', 'sat-loin']) map.setLayoutProperty(l, 'visibility', l === 'sat-loin' ? 'visible' : sat ? 'visible' : 'none'); map.setLayoutProperty('pres', 'visibility', pr ? 'visible' : 'none');
  map.setPaintProperty('sat', 'raster-opacity', pr ? Z(5, 0, 6, 1) : Z(5, 0, 6, 1, 14.1, 1, 14.8, 0)); for (const l of ['bat-tous', 'toits']) map.setLayoutProperty(l, 'visibility', pr ? 'none' : 'visible');
  for (const l of ROUTES) { map.setLayoutProperty(l, 'visibility', pr ? 'none' : 'visible'); map.setLayerZoomRange(l, sat ? 14.2 : ZR[l], 24); } }
async function verifie() { if (!sat || map.getZoom() < 10) return; const c = map.getCenter(), v = await couvert(c.lng, c.lat); if (v !== photo) { photo = v; couches(); } }
function fond(v) { sat = v; $('b-fond').textContent = v ? 'Plan' : 'Satellite'; couches(); }
$('b-fond').onclick = async () => { ratés = 0; fond(!sat); await verifie(); if (sat && !photo && map.getZoom() > 14.1) toast('Pas de photo aérienne libre dans ce pays : de très près, la carte reste en plan.', 5000); }; map.on('moveend', verifie);
map.on('error', e => { if (!navigator.onLine) { if ((e.sourceId === 'plan' || e.sourceId === 'sat') && !window.horsZone) { window.horsZone = 1; toast('Hors ligne : ce coin de carte n’est pas téléchargé.'); setTimeout(() => window.horsZone = 0, 20000); } return; } if (e.sourceId === 'sat' && sat && !photo && ++ratés === 6) { fond(false); toast('Images Sentinel indisponibles : retour au plan.'); } if (e.sourceId === 'plan' && !window.planKo) { window.planKo = 1; toast('Plan des rues indisponible. Le globe marche quand même.'); } });
for (const ev of ['mousedown', 'touchstart']) map.on(ev, () => { if (LEC.dit && !LEC.pause && document.body.classList.contains('simu') && $('l-p')) { LEC.pause = true; LEC.dit(LEC.k); toast('En pause : bouge la carte, puis ▶️ pour repartir.', 2500); } });
map.on('dragstart', () => { if (essai) { essai = false; tour++; actif(''); } });   // on reprend la main en touchant la carte
var pret = new Promise(ok => map.on('load', ok));
map.on('load', () => { poseLieux(); puces();
  peindre(); actif('b-globe'); setTimeout(() => { const e = document.querySelector('.maplibregl-ctrl-attrib'); if (e) { e.classList.remove('maplibregl-compact-show'); e.removeAttribute('open'); } }, 5000); map.on('move', places); map.on('moveend', cherche); map.on('idle', hauteurs); map.on('click', e => { if (choix) parToucher([e.lngLat.lng, e.lngLat.lat]); }); map.on('click', 'bat', e => { if (choix) return; const l = LIEUX.find(y => y.id === e.features[0].properties.id); if (l) fiche(l); }); });
Object.assign(window, { LABO: { importe, TRIP, ville, simuler, direct, get SIM() { return SIM; }, get LV() { return LV; }, transports, get OBJ() { return OBJ; }, get BT() { return BT; }, trajet, ranger, TRAJETS, parAdresse, FORMES, LIEUX, vus, cherche } });
