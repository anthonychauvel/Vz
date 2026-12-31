// Le voyageur : personnage « Adventurer » de Quaternius (Ultimate Modular Men, CC0), avec ses vraies animations de marche. Taille 1, regarde vers −Z.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
export function voyageur(couleur) {
  const g = new THREE.Group(), u = g.userData; let mix, A = {}, cour = '';
  u.pret = new GLTFLoader().loadAsync('data/voyageur.glb').then(({ scene, animations }) => {
    scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(scene, true), h = b.max.y - b.min.y, k = 1 / h; scene.scale.multiplyScalar(k); scene.position.y = -b.min.y * k; scene.rotation.y = Math.PI;
    const T = { LightGreen: couleur, Green: '#2b4778', Brown: '#8a5a2b', Brown2: '#5f3c1c', Skin: '#dda17c', Hair: '#3b2416', Grey: '#5b6472' };
    scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material; if (T[m.name]) m.color.set(T[m.name]); m.metalness = 0; m.roughness = .8; });
    g.add(scene); mix = new THREE.AnimationMixer(scene); for (const c of animations) A[c.name.split('|').pop()] = mix.clipAction(c); u.va('Idle_Neutral'); mix.update(0);
  });
  u.va = n => { if (n === cour || !A[n]) return; const a = A[n]; a.reset().play(); if (A[cour]) a.crossFadeFrom(A[cour], .25); cour = n; };
  u.temps = dt => mix && mix.update(dt * (cour === 'Walk' ? 1.35 : 1));
  // ombre ronde sous les pieds
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), d = x.createRadialGradient(32, 32, 4, 32, 32, 31); d.addColorStop(0, 'rgba(0,0,0,.5)'); d.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; g.add(o);
  return g;
}
