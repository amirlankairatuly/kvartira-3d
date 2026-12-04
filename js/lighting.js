// Final lighting and image pipeline (after furnishing).
//  - warm, low-contrast balance like the GreenLine renders
//  - image-based fill light captured from the room itself (colour bleed from floor, walls, window)
//  - on capable devices: ambient occlusion + a little bloom on the light sources
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function applyFinalLighting(renderer, scene, room, { quality }) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;

  // rebalance the room's daylight: softer sky fill, warmer and weaker sun, window glow kept
  room.group.traverse((o) => {
    if (o.isHemisphereLight) { o.intensity = 0.55; o.color.set('#f3ece2'); o.groundColor.set('#cdb79a'); }
    if (o.isDirectionalLight) { o.intensity = 0.9; o.color.set('#ffe9cf'); }
    if (o.isRectAreaLight) { o.intensity = 4.2; o.color.set('#fff3e4'); if (quality !== 'high') o.visible = false; } // area lights are costly on phones
    if (o.isHemisphereLight && quality !== 'high') o.intensity = 0.95;
  });

  // image-based light from the room: render the scene into a small cube map from the middle of the
  // living room and use it as the environment for every standard material
  const pmrem = new THREE.PMREMGenerator(renderer);
  const centre = new THREE.Vector3(2.2, 1.5, 3.6);
  scene.position.copy(centre).multiplyScalar(-1);
  scene.updateMatrixWorld(true);
  const env = pmrem.fromScene(scene, 0.03, 0.1, 100).texture;
  scene.position.set(0, 0, 0);
  scene.updateMatrixWorld(true);
  pmrem.dispose();
  scene.environment = env;
  scene.traverse((o) => {
    const m = o.material;
    if (m && 'envMapIntensity' in m) m.envMapIntensity = m.userData.env ?? 0.85;
  });
}

export function createComposer(renderer, scene, camera, { quality }) {
  if (quality !== 'high') return null;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, size.x, size.y);
  ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  ao.blendIntensity = 0.9;
  composer.addPass(ao);
  composer.addPass(new UnrealBloomPass(size, 0.18, 0.7, 0.92));
  composer.addPass(new OutputPass());
  return composer;
}
