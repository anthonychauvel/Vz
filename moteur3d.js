// Tout ce qui est animé en 3D. Ce fichier (et Three.js) n’est chargé que quand on lance une simulation : les cartes restent légères.
import * as THREE from './vendor/three.module.min.js';
import { avion, ombre, reflets } from './avion.js?v=2';
import { voyageur } from './perso.js?v=5';
export { rame } from './vehicules.js?v=3';

const scene = o => { const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(-40, 90, 60); s.add(d, o); return s; };
// Les modèles regardent vers −Z (le nord), Y vers le haut, et tiennent dans une taille de 1
export const OBJ = { ombre: { o: ombre(), px: 185 }, avion: { o: avion(), px: 185 }, marcheur: { o: voyageur(0), px: 118 }, amie: { o: voyageur(1), px: 113 }, ami: { o: voyageur(2), px: 118 }, ...Object.fromEntries([0, 1, 2, 3].map(i => ['w' + i, { o: new THREE.Group(), px: 10 }])) };
for (const k in OBJ) Object.assign(OBJ[k], { s: scene(OBJ[k].o), vu: false, p: [0, 0], alt: 0, cap: 0, tangage: 0, roulis: 0 });
export let map, cache; export const relie = (m, c) => { map = m; cache = c; };
export const couche3d = { id: 'objets', type: 'custom', renderingMode: '3d',
  onAdd(m, gl) { this.cam = new THREE.Camera(); this.r = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }); this.r.autoClear = false; const env = reflets(this.r); for (const [S, e, a, b] of [[OBJ.avion.s, .42, .08, .62], ...['marcheur', 'amie', 'ami'].map(k => [OBJ[k].s, .7, .35, .9]), ...[0, 1, 2, 3].map(i => [OBJ['w' + i].s, .6, .5, 1.05])]) { S.environment = env; S.environmentIntensity = e; for (const c of S.children) if (c.isLight) c.intensity *= c.isHemisphereLight ? a : b; } this.r.resetState(); },
  render(gl, a) {
    const pp = new THREE.Matrix4().fromArray(a.defaultProjectionData.mainMatrix), z = map.getZoom();
    const prof = p => pp.clone().multiply(new THREE.Matrix4().fromArray(map.transform.getMatrixForModel(p, 0))).elements[15];   // le plus loin d’abord
    let fait = false;   // les wagons d’une même rame partagent la profondeur : ils se cachent correctement entre eux
    for (const x of Object.values(OBJ).filter(x => x.vu).map(x => [prof(x.p), x]).sort((a, b) => b[0] - a[0]).map(a => a[1])) {
      const wagon = x.l > 0;
      const t = x.px * 40075016 * Math.cos(x.p[1] * Math.PI / 180) / (512 * 2 ** z);   // toujours la même taille à l’écran
      x.o.rotation.set(x.tangage, -x.cap * Math.PI / 180, x.roulis, 'YXZ');
      if (cache(x.p)) continue;
      const mvp = pp.clone().multiply(new THREE.Matrix4().fromArray(map.transform.getMatrixForModel(x.p, x.alt))).scale(new THREE.Vector3(t, t, t)), inv = mvp.clone().invert(), c = this.cam;
      // vraie direction du regard, pour que la lumière et les reflets du modèle soient justes
      const p0 = new THREE.Vector3(0, 0, -1).applyMatrix4(inv), p1 = new THREE.Vector3(0, 0, 1).applyMatrix4(inv); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
      c.matrixWorld.lookAt(p0, p1, new THREE.Vector3(0, 1, 0)); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix = mvp.multiply(c.matrixWorld); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      this.r.resetState(); if (!wagon || !fait) gl.clear(gl.DEPTH_BUFFER_BIT); fait = fait || wagon; this.r.render(x.s, c); }
  } };
