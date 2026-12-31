// Avion de ligne dessiné pour Vezoria : regarde vers −Z (le nord), Y vers le haut, longueur 1.
import * as THREE from './vendor/three.module.min.js';
const T2 = Math.PI * 2, lisse = t => t * t * (3 - 2 * t), R = .053;
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .32, metalness: .05, ...o });
function toile(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; }

// profil du fuselage : rayon et hauteur du centre selon z (−0,5 = nez, 0,5 = queue)
function profil(z) {
  if (z < -.36) { const t = (z + .5) / .14; return [R * Math.pow(Math.max(0, 1 - (1 - t) ** 2.1), .62), -.012 * (1 - t) ** 1.6]; }
  if (z > .17) { const t = (z - .17) / .33, r = R * (1 - .9 * Math.pow(t, 1.55)); return [r, (R - r) * .82]; }
  return [R, 0];
}
function fuselage() {
  const N = 90, S = 40, p = [], uv = [], ix = [];
  for (let i = 0; i <= N; i++) { const q = i / N, z = -.5 + (q < .3 ? .14 * (q / .3) ** 1.7 : .14 + .86 * (q - .3) / .7), [r, y] = profil(z);
    for (let j = 0; j <= S; j++) { const a = j / S * T2; p.push(Math.sin(a) * r, y + Math.cos(a) * r * 1.03, z); uv.push(z + .5, j / S); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= N; i++) { const a = i * (S + 1), b = a + S, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  // peinture : horizontal = du nez à la queue ; vertical = tour du fuselage (0 = dessus, ¼ = côté droit, ½ = ventre, ¾ = côté gauche)
  const map = toile(4096, 1024, (c, w, h) => {
    c.fillStyle = '#fbfcfe'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9d2de'; c.fillRect(0, h * .36, w, h * .28);
    c.fillStyle = '#1d4ed8'; c.fillRect(0, h * .345, w, h * .017); c.fillRect(0, h * .638, w, h * .017);
    const q = (x0, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(w * x0, h * .5); c.lineTo(w * (x0 + .16), 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w * (x0 + .16), h); c.closePath(); c.fill(); };
    q(.68, '#f97316'); q(.70, '#1d4ed8'); q(.76, '#1e3a8a');
    for (const [y, sy] of [[.225, 1], [.775, -1]]) {
      for (let x = .125; x < .735; x += .0118) { if (Math.abs(x - .30) < .009 || Math.abs(x - .52) < .009) continue; c.fillStyle = '#8c99ab'; c.beginPath(); c.roundRect(w * x - 11, h * y - 16, 22, 32, 10); c.fill(); c.fillStyle = '#16233c'; c.beginPath(); c.roundRect(w * x - 8, h * y - 12, 16, 25, 8); c.fill(); }
      c.strokeStyle = '#9aa7b8'; c.lineWidth = 4; for (const x of [.108, .752]) { c.beginPath(); c.roundRect(w * x - 24, h * (y + .012 * sy) - 52, 48, 112, 12); c.stroke(); }
      for (const x of [.30, .52]) { c.beginPath(); c.roundRect(w * x - 15, h * y - 28, 30, 58, 9); c.stroke(); }
      c.save(); c.translate(w * .235, h * (y - .092 * sy)); c.scale(sy > 0 ? -1 : 1, sy > 0 ? 1 : -1); c.fillStyle = '#1e3a8a'; c.font = '800 92px system-ui, -apple-system, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VEZORIA', 0, 0); c.restore();
      // vitres du poste de pilotage
      c.fillStyle = '#0d1729'; for (const [a, b, d, e] of [[.0265, .036, .05, .118], [.038, .0475, .075, .15], [.0495, .058, .11, .165]]) { const Y = v => h * (sy > 0 ? v : 1 - v); c.beginPath(); c.moveTo(w * a, Y(d + .012)); c.lineTo(w * b, Y(d)); c.lineTo(w * b, Y(e)); c.lineTo(w * a, Y(e - .004)); c.closePath(); c.fill(); }
    }
  });
  return new THREE.Mesh(g, std('#ffffff', { map }));
}
// aile, empennage ou dérive : on relie des profils d’aile. s = [envergure, hauteur, z du bord d’attaque, corde, épaisseur]
function voilure(secs, m, cote = 1, debout = false) {
  const C = [0, .012, .05, .12, .22, .35, .5, .68, .85, 1], e = x => 5 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), pr = [...C.map(x => [x, e(x)]), ...C.slice(1, -1).reverse().map(x => [x, -e(x) * .75])], n = pr.length, p = [], uv = [], ix = [];
  secs.forEach(([x, y, z, c, t], i) => pr.forEach(([a, b]) => { const h = b * c * t; p.push(...(debout ? [h, y, z + a * c] : [x * cote, y + h, z + a * c])); uv.push(i / (secs.length - 1), a); }));
  const inv = debout ? true : cote < 0;
  for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; ix.push(...(inv ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
  const k = (secs.length - 1) * n; for (let j = 1; j < n - 1; j++) ix.push(...(inv ? [k, k + j + 1, k + j] : [k, k + j, k + j + 1]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); m.side = THREE.DoubleSide; return new THREE.Mesh(g, m);
}
function moteur() {
  const g = new THREE.Group(), tour = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 32), m); o.rotation.x = Math.PI / 2; return o; };   // y du tour → z
  const dbl = { side: THREE.DoubleSide };
  g.add(tour([[.0275, -.062], [.0305, -.058], [.0335, -.035], [.034, -.005], [.031, .03], [.0265, .052]], std('#1d4ed8', dbl)));
  g.add(tour([[.0262, -.05], [.0268, -.06], [.0285, -.0635], [.0305, -.059]], std('#e8edf4', { metalness: .9, roughness: .18, ...dbl })));
  g.add(tour([[.0262, -.05], [.0262, -.02]], std('#39445a', dbl)), tour([[.019, .035], [.017, .06], [.012, .078]], std('#6b7687', { metalness: .7, roughness: .4, ...dbl })), tour([[.01, .06], [.0, .1]], std('#4b5566', { metalness: .6 })));
  const v = new THREE.Group(), pale = std('#5d6980', { metalness: .6, roughness: .35, ...dbl }); for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(.0062, .022), pale); b.position.y = .0145; b.rotation.y = .55; const h = new THREE.Group(); h.rotation.z = i / 18 * T2; h.add(b); v.add(h); }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.0068, .014, 16), std('#eef2f8')); cone.rotation.x = -Math.PI / 2; cone.position.z = -.007; v.add(cone); v.position.z = -.04; g.add(v);
  const fond = new THREE.Mesh(new THREE.CircleGeometry(.026, 24), new THREE.MeshBasicMaterial({ color: '#0d1420', side: THREE.DoubleSide })); fond.position.z = -.032; g.add(fond); g.userData.v = v; return g;
}
export function avion() {
  const g = new THREE.Group(), roues = [], corps = fuselage(); g.add(corps);
  const aile = toile(1024, 512, (c, w, h) => { c.fillStyle = '#d5dce6'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3f6fa'; c.fillRect(0, 0, w, h * .1); c.strokeStyle = '#9fabbb'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h * .16); c.lineTo(w, h * .16); c.moveTo(0, h * .72); c.lineTo(w * .86, h * .72); for (const x of [.2, .45, .66]) { c.moveTo(w * x, h * .72); c.lineTo(w * x, h); } for (let i = 0; i < 4; i++) { c.moveTo(w * (.3 + i * .09), h * .5); c.lineTo(w * (.36 + i * .09), h * .5); } c.stroke(); });
  for (const s of [-1, 1]) {
    g.add(voilure([[.02, -.030, -.135, .225, .13], [.052, -.028, -.118, .2, .13], [.165, -.016, -.045, .118, .115], [.31, .003, .038, .083, .1], [.452, .024, .12, .05, .09]], std('#ffffff', { map: aile, roughness: .42 }), s));
    g.add(voilure([[.452, .024, .12, .05, .09], [.463, .029, .128, .046, .08], [.471, .046, .143, .036, .08], [.477, .088, .172, .018, .08]], std('#f97316'), s));
    g.add(voilure([[.0, .043, .375, .11, .1], [.02, .044, .382, .102, .1], [.165, .058, .455, .042, .09]], std('#eef2f7'), s));
    const m = moteur(); m.position.set(s * .158, -.062, -.052); g.add(m); roues.push(m.userData.v);
    const pyl = new THREE.Mesh(new THREE.BoxGeometry(.007, .03, .1), std('#dfe5ee')); pyl.position.set(s * .158, -.026, -.012); g.add(pyl);
    for (const x of [.1, .225, .315]) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(.0055, .05, 4, 8), std('#cfd7e2')); c.rotation.x = Math.PI / 2; c.position.set(s * x, -.03 + x * .1, .02 + x * .28); g.add(c); }
  }
  const der = toile(512, 512, (c, w, h) => { c.fillStyle = '#1e3a8a'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d4ed8'; c.fillRect(w * .32, 0, w * .68, h); c.fillStyle = '#f97316'; c.fillRect(w * .62, 0, w * .16, h); });
  g.add(voilure([[0, .04, .285, .2, .06], [0, .062, .315, .165, .09], [0, .13, .372, .118, .085], [0, .212, .438, .072, .08]], std('#ffffff', { map: der }), 1, true));
  const carene = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), std('#c9d2de')); carene.scale.set(.05, .026, .155); carene.position.set(0, -.04, .005); g.add(carene);
  // feux : rouge à gauche, vert à droite, éclat blanc
  const feu = (c, x, y, z) => { const o = new THREE.Mesh(new THREE.SphereGeometry(.0055, 8, 8), new THREE.MeshBasicMaterial({ color: c })); o.position.set(x, y, z); g.add(o); return o; };
  feu('#ff2d2d', -.468, .034, .135); feu('#22e06b', .468, .034, .135); const eclat = [feu('#ffffff', 0, .02, .502), feu('#ff4040', 0, .056, .0)];
  // traînées de condensation
  const fum = toile(16, 256, (c, w, h) => { const d = c.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(255,255,255,0)'); d.addColorStop(.06, 'rgba(255,255,255,.85)'); d.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = d; c.fillRect(0, 0, w, h); }), mf = new THREE.MeshBasicMaterial({ map: fum, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 });
  for (const s of [-1, 1]) { const q = new THREE.BufferGeometry(), a = s * .158, L = 2.6; q.setAttribute('position', new THREE.Float32BufferAttribute([a - .006, -.062, .05, a + .006, -.062, .05, a - .045, -.062, L, a + .045, -.062, L], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); q.setIndex([0, 2, 1, 1, 2, 3]); g.add(new THREE.Mesh(q, mf)); }
  g.userData.anime = (t, haut) => { for (const v of roues) v.rotation.z = t / 40; const e = t % 1100 < 90; eclat.forEach(o => o.visible = e); mf.opacity = haut * .8; };
  return g;
}
// ombre douce au sol : silhouette floutée sur une image
export function ombre() { const t = toile(256, 256, (c, w) => { c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 9; c.shadowOffsetX = 1000; c.translate(-1000 + w / 2, w / 2); c.scale(230, 230); c.beginPath(); c.ellipse(0, 0, R, .5, 0, 0, T2); c.fill();
    for (const s of [-1, 1]) for (const P of [[[0, -.13], [.17, -.04], [.47, .13], [.47, .17], [.17, .08], [0, .1]], [[0, .37], [.17, .455], [.17, .49], [0, .48]]]) { c.beginPath(); P.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * s, y)); c.fill(); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(256 / 230, 256 / 230), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); t.flipY = true; g.userData.m = m.material; return g; }
// ciel et sol simples : ce qui se reflète sur la peinture et le métal
export function reflets(r) { const s = new THREE.Scene(), t = toile(4, 256, (c, w, h) => { const d = c.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#4f8fe0'); d.addColorStop(.46, '#e9f3ff'); d.addColorStop(.52, '#b9b3a4'); d.addColorStop(1, '#4e5a4a'); c.fillStyle = d; c.fillRect(0, 0, w, h); }); t.flipY = true;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }))); const so = new THREE.Mesh(new THREE.SphereGeometry(.9, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 13, 11) })); so.position.set(-4, 7, 4); s.add(so);
  const p = new THREE.PMREMGenerator(r), e = p.fromScene(s, .02).texture; p.dispose(); return e; }
