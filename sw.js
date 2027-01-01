// Labo hors ligne. Deux caches : l’appli (toujours la dernière version quand il y a du réseau) et les cartes du voyage (seulement ce que tu as téléchargé).
const APP = 'labo-app', VOYAGE = 'labo-voyage';
const FICHIERS = ['./', 'index.html', 'style.css', 'labo.js', 'depart.js', 'stock.js', 'avion.js', 'perso.js', 'orthos.js', 'trajets.js', 'vehicules.js', 'moteur3d.js', 'simu.js', 'liaisons.js', 'lieu.js', 'guide.js', 'rues.js', 'fuseaux.js', 'traces.js', 'gares.js', 'ordre.js', 'excursions.js', 'cartes.js', 'souvenirs.js', 'looks.js', 'live.js', 'voyage.js', 'data/aeroports.json', 'transports.js', 'hors-ligne.js', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'vendor/three.module.min.js', 'vendor/GLTFLoader.js', 'vendor/BufferGeometryUtils.js',
  'data/pays.json', 'data/villes.json', 'data/voyageur.glb', 'data/voyageuse.glb', 'data/voyageur-2.glb', 'img/perso-0.webp', 'img/perso-1.webp', ...Array.from({ length: 10 }, (_, i) => `img/perso-${i + 2}.webp`)];
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(APP); await Promise.all(FICHIERS.map(async f => { const u = new URL(f, self.registration.scope).href, r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); await c.put(u, await net_(r)); })); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { const c = await caches.open(APP); for (const q of await c.keys()) { const r = await c.match(q); if (r && r.redirected) await c.delete(q); } await self.clients.claim(); })()));
// le plan change d’adresse chaque semaine : on range les morceaux par zoom/x/y, sans la version
const cle = u => { const m = u.hostname === 'tiles.openfreemap.org' && u.pathname.match(/\/(\d+\/\d+\/\d+)\.pbf$/); return m ? 'https://tiles.openfreemap.org/z/' + m[1] : u.origin + u.pathname; };
// « labo.html » devient « labo » chez l’hébergeur : une page redirigée ne s’affiche pas si on la rend telle quelle
const net_ = async r => r.redirected ? new Response(await r.blob(), { status: r.status, headers: r.headers }) : r;
const essai = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error('lent')), ms))]);
self.addEventListener('fetch', e => { const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (u.origin === location.origin) { if (q.headers.has('range') || u.pathname.endsWith('terre.bin') || u.pathname.includes('/lignes/')) return;
    e.respondWith((async () => { const c = await caches.open(APP), k = u.origin + u.pathname, vieux = await c.match(k); const net = fetch(k, { cache: 'no-cache' }).then(net_).then(async r => { if (r.ok) await c.put(k, r.clone()); return r; });
      try { return await (vieux ? essai(net, 5000) : net); } catch (x) { net.catch(() => {}); if (vieux) return net_(vieux); throw x; } })()); return; }
  if (u.hostname === 'tiles.openfreemap.org' || u.hostname === 'tiles.maps.eox.at') { const style = u.pathname === '/planet';
    e.respondWith((async () => { const c = await caches.open(VOYAGE), garde = await c.match(cle(u)); if (style) { try { return await essai(fetch(q), 6000); } catch (x) { if (garde) return garde; throw x; } } return garde || fetch(q); })()); } });
