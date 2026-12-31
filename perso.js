// Les voyageurs : trois personnages de Quaternius (Ultimate Modular Men / Women, CC0). Même squelette, donc mêmes animations. Taille 1, regardent vers −Z.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
const QUI = [
  { f: 'voyageur', c: { LightGreen: '#f97316', Green: '#2b4778', Brown: '#8a5a2b', Brown2: '#5f3c1c', Skin: '#dda17c', Hair: '#3b2416', Grey: '#5b6472' } },
  { f: 'voyageuse', c: { White: '#0d9488', Grey: '#28395c', Hair_Brown: '#5a3218', Hair_Blond: '#8a5a2b', Orange: '#f1f4f8', Skin: '#e2ab88' } },
  { f: 'voyageur-2', c: { Red_Dark: '#e2e8f0', LightBrown: '#7c3aed', White: '#f1f4f8', LightBlue: '#1f3a68', Skin: '#a86f4a', Skin_Darker: '#96613f' } }
];
const F = {}, lit = f => F[f] || (F[f] = new GLTFLoader().loadAsync(`data/${f}.glb`));
export function voyageur(i) {
  const g = new THREE.Group(), u = g.userData, Q = QUI[i]; let mix, A = {}, cour = '';
  u.charge = () => u.pret || (u.pret = Promise.all([lit(Q.f), lit('voyageur')]).then(([{ scene }, { animations }]) => {
    scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(scene, true), h = b.max.y - b.min.y, k = 1 / h; scene.scale.multiplyScalar(k); scene.position.y = -b.min.y * k; scene.rotation.y = Math.PI;
    scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material; if (Q.c[m.name]) m.color.set(Q.c[m.name]); m.metalness = 0; m.roughness = .8; });
    g.add(scene); mix = new THREE.AnimationMixer(scene); for (const c of animations) A[c.name.split('|').pop()] = mix.clipAction(c); u.va('Idle_Neutral'); mix.update(0);
  }).catch(e => { u.pret = null; throw e; }));
  u.va = n => { if (n === cour || !A[n]) return; const a = A[n]; a.reset().play(); if (A[cour]) a.crossFadeFrom(A[cour], .25); cour = n; };
  u.temps = dt => mix && mix.update(dt * (cour === 'Walk' ? 1.35 : 1));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), d = x.createRadialGradient(32, 32, 4, 32, 32, 31); d.addColorStop(0, 'rgba(0,0,0,.5)'); d.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; g.add(o);
  return g;
}
