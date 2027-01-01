// Les voyageurs : trois personnages de Quaternius (Ultimate Modular Men / Women, CC0). Même squelette, donc mêmes animations. Taille 1, regardent vers −Z.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { LOOKS } from './looks.js?v=1';
const F = {}, lit = (f, k = '') => F[f + k] || (F[f + k] = new GLTFLoader().loadAsync(`data/${f}.glb`).catch(e => { delete F[f + k]; throw e; }));
export function voyageur(i) {
  const g = new THREE.Group(), u = g.userData; let n0 = i, Q = LOOKS[i], corps = null, mix, A = {}, cour = '';
  u.charge = () => u.pret || (u.pret = Promise.all([new GLTFLoader().loadAsync(`data/${Q.f}.glb`), lit('voyageur')]).then(([{ scene }, { animations }]) => { if (corps) g.remove(corps); corps = scene; A = {}; cour = '';
    scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(scene, true), h = b.max.y - b.min.y, k = 1 / h; scene.scale.multiplyScalar(k); scene.position.y = -b.min.y * k; scene.rotation.y = Math.PI;
    scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material; if (Q.c[m.name]) m.color.set(Q.c[m.name]); m.metalness = 0; m.roughness = .8; });
    g.add(scene); mix = new THREE.AnimationMixer(scene); for (const c of animations) A[c.name.split('|').pop()] = mix.clipAction(c); u.va('Idle_Neutral'); mix.update(0);
  }).catch(e => { u.pret = null; throw e; }));
  // changer de personnage : le modèle est repris au prochain chargement
  u.habille = n => { if (n === n0 || !LOOKS[n]) return; n0 = n; Q = LOOKS[n]; u.pret = null; };
  u.va = n => { if (n === cour || !A[n]) return; const a = A[n]; a.reset().play(); if (A[cour]) a.crossFadeFrom(A[cour], .25); cour = n; };
  u.temps = dt => mix && mix.update(dt * (cour === 'Walk' ? 1.35 : 1));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), d = x.createRadialGradient(32, 32, 4, 32, 32, 31); d.addColorStop(0, 'rgba(0,0,0,.5)'); d.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; g.add(o);
  return g;
}
