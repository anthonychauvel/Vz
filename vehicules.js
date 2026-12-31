// Véhicules 3D : modèles de Michael van Bonn, 3dcity.live, CC BY 4.0 (couleurs changées, fichiers allégés). Chargés seulement pour la simulation.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { VEH } from './trajets.js?v=5';

/* ───────── modèles ───────── */
const cache = {}, charge = n => cache[n] || (cache[n] = new GLTFLoader().loadAsync(`data/vehicules/${n}.glb`).then(g => g.scene).catch(e => { delete cache[n]; throw e; }));
let tache; const ombre = (l, w) => { if (!tache) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 9; x.shadowOffsetX = 500; x.fillRect(-486, 14, 100, 36); tache = new THREE.CanvasTexture(c); }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(l * 1.28, w * 1.78), new THREE.MeshBasicMaterial({ map: tache, transparent: true, depthWrite: false })); o.rotation.set(-Math.PI / 2, 0, Math.PI / 2); return o; };
export async function rame(v) { const V = VEH[v]; return Promise.all(V.rame.map(async ([n, l, inv]) => { const s = (await charge(n)).clone(true), g = new THREE.Group(); s.rotation.y = inv ? -Math.PI / 2 : Math.PI / 2;
    s.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.material = o.material.clone(); const m = o.material, c = V.c[m.name]; if (c) m.color.set(c); m.metalness = /rim|steel|chrome/.test(m.name) ? .6 : 0; m.roughness = /glass|gloss|screen/.test(m.name) ? .28 : /paint|lower|upper|front|band/.test(m.name) ? .35 : .7; });
    g.add(ombre(l, 2.8), s); return { g, l }; })); }
