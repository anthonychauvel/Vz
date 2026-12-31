// Photos aériennes officielles et libres, pays par pays : le satellite de très près, sans Esri et sans clé.
const G = 'service=WMTS&request=GetTile&version=1.0.0&format=image/jpeg';
export const PAYS = [   // [ouest, sud, est, nord], zoom max, adresse
  ['nl', [3.3, 50.75, 7.23, 53.6], 19, 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg'],
  ['ch', [5.9, 45.8, 10.5, 47.85], 19, 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg'],
  ['fr', [-5.2, 41.3, 9.6, 51.1], 19, `https://data.geopf.fr/wmts?${G}&layer=ORTHOIMAGERY.ORTHOPHOTOS&style=normal&tilematrixset=PM&tilematrix={z}&tilerow={y}&tilecol={x}`],
  ['es', [-18.2, 27.6, 4.4, 43.9], 19, `https://www.ign.es/wmts/pnoa-ma?${G}&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}`],
  ['us', [-125, 24.4, -66.9, 49.4], 16, 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'],
  ['jp', [122.9, 24, 146, 45.6], 18, 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg']
];
export const CREDIT = 'Photos aériennes : IGN (France), swisstopo, PNOA © IGN España, Beeldmateriaal Nederland, USGS, GSI Japan';
const pos = (z, x, y) => [x / 2 ** z * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI];
const VIDE = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
// une image presque vide (blanche, hors du pays) pèse moins de 2,5 Ko : on essaie le pays suivant
async function image(z, x, y, signal) { const p = pos(z, x + .5, y + .5);
  for (const [, b, zm, u] of PAYS) { if (z > zm || p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue;
    try { const r = await fetch(u.replace('{z}', z).replace('{x}', x).replace('{y}', y), { signal }); if (r.ok) { const d = await r.arrayBuffer(); if (d.byteLength > 2500) return d; } } catch (e) { if (signal && signal.aborted) throw e; } }
  return null; }
export const tuile = async (url, signal) => { const [z, x, y] = url.split('/').map(Number); return (await image(z, x, y, signal)) || VIDE.slice().buffer; };
const vu = {};
export function couvert(lng, lat) { if (!navigator.onLine) return Promise.resolve(false); const z = 15, n = 2 ** z, x = Math.floor((lng + 180) / 360 * n), s = lat * Math.PI / 180, y = Math.floor((1 - Math.asinh(Math.tan(s)) / Math.PI) / 2 * n), k = x + '/' + y; return vu[k] || (vu[k] = image(z, x, y).then(Boolean)); }
