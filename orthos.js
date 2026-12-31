// Photos aériennes officielles et libres, pays par pays : le satellite de très près, sans Esri et sans clé.
const G = 'service=WMTS&request=GetTile&version=1.0.0&format=image/jpeg';
const wms = (u, l) => `${u}?service=WMS&request=GetMap&version=1.3.0&layers=${l}&styles=&format=image/jpeg&crs=EPSG:3857&width=256&height=256&bbox={bbox}`;
// frontière du Portugal, à quelques kilomètres près : la photo espagnole n’y montre qu’une tache bleue
const PT = [[-8.87, 41.87], [-8.2, 42.15], [-8.16, 41.81], [-7.2, 41.88], [-6.6, 41.94], [-6.19, 41.58], [-6.93, 41.03], [-6.8, 40.35], [-7.03, 40.18], [-6.87, 40.01], [-7.01, 39.67], [-7.53, 39.66], [-6.96, 39.05], [-7.05, 38.9], [-7.3, 38.45], [-6.95, 38.2], [-7.1, 38.04], [-7.45, 37.7], [-7.42, 37.18], [-7.4, 36.9], [-9.2, 36.8], [-9.7, 38.7], [-9, 41.9]];
const auPT = p => { let d = false; for (let i = 0, j = PT.length - 1; i < PT.length; j = i++) if ((PT[i][1] > p[1]) !== (PT[j][1] > p[1]) && p[0] < (PT[j][0] - PT[i][0]) * (p[1] - PT[i][1]) / (PT[j][1] - PT[i][1]) + PT[i][0]) d = !d; return d; };
const PNOA = `https://www.ign.es/wmts/pnoa-ma?${G}&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}`;
export const PAYS = [   // [ouest, sud, est, nord], zoom max, adresse
  ['pt', [-9.7, 36.8, -6.1, 42.2], 19, wms('https://cartografia.dgterritorio.gov.pt/wms/ortos2018', 'Ortos2018-RGB'), auPT],
  ['bxl', [4.24, 50.76, 4.49, 50.92], 19, wms('https://geoservices-grid.irisnet.be/geoserver/urbisgrid/ows', 'Ortho')],
  ['nl', [3.3, 50.75, 7.23, 53.6], 19, 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg'],
  ['ch', [5.9, 45.8, 10.5, 47.85], 19, 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg'],
  ['fr', [-5.2, 41.3, 9.6, 51.1], 19, `https://data.geopf.fr/wmts?${G}&layer=ORTHOIMAGERY.ORTHOPHOTOS&style=normal&tilematrixset=PM&tilematrix={z}&tilerow={y}&tilecol={x}`],
  ['es', [-9.4, 35.95, .3, 43.9], 19, PNOA, p => !auPT(p)], ['es', [.3, 38.5, 4.4, 43], 19, PNOA], ['es', [-18.2, 27.6, -13.3, 29.5], 19, PNOA],
  ['us', [-125, 24.4, -66.9, 49.4], 16, 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'],
  ['jp', [122.9, 24, 146, 45.6], 18, 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg']
];
export const CREDIT = 'Photos aériennes : IGN (France), swisstopo, PNOA © IGN España, Direção-Geral do Território (Portugal), UrbIS © Paradigm (Bruxelles), Beeldmateriaal Nederland, USGS, GSI Japan';
const pos = (z, x, y) => [x / 2 ** z * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI];
const VIDE = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
// une image presque vide (blanche, hors du pays) pèse moins de 2,5 Ko : on essaie le pays suivant
async function image(z, x, y, signal) { const p = pos(z, x + .5, y + .5);
  for (const [, b, zm, u, ici] of PAYS) { if (z > zm || (ici && !ici(p)) || p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue;
    try { const r = await fetch(u.replace('{z}', z).replace('{x}', x).replace('{y}', y).replace('{bbox}', () => { const t = 40075016.685578488 / 2 ** z, o = 20037508.342789244; return [x * t - o, o - (y + 1) * t, (x + 1) * t - o, o - y * t].join(','); }), { signal }); if (r.ok) { const d = await r.arrayBuffer(); if (d.byteLength > 2500) return d; } } catch (e) { if (signal && signal.aborted) throw e; } }
  return null; }
export const tuile = async (url, signal) => { const [z, x, y] = url.split('/').map(Number); return (await image(z, x, y, signal)) || VIDE.slice().buffer; };
const vu = {};
export function couvert(lng, lat) { if (!navigator.onLine) return Promise.resolve(false); const z = 15, n = 2 ** z, x = Math.floor((lng + 180) / 360 * n), s = lat * Math.PI / 180, y = Math.floor((1 - Math.asinh(Math.tan(s)) / Math.PI) / 2 * n), k = x + '/' + y; return vu[k] || (vu[k] = image(z, x, y).then(Boolean)); }
