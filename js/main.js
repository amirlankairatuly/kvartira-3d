import * as THREE from 'three';
import { buildRoom } from './room/room.js';
import { buildInterior } from './interior/interior.js';
import { Walk } from './walk/walk.js?v=3';
import { PX_PER_M, ORIGIN } from './room/plan-data.js';
import { applyFinalLighting, createComposer } from './lighting.js';
import { Tour } from './tour/tour.js?v=3';

const params = new URLSearchParams(location.search);
const isPhone = Math.min(screen.width, screen.height) < 700 || /Mobi/i.test(navigator.userAgent);
const quality = params.get('q') || (isPhone ? 'low' : 'high');

const canvas = document.getElementById('gl');
const planImg = document.getElementById('plan');
const mix = document.getElementById('mix');
const fade = document.getElementById('fade');
const modeButtons = [...document.querySelectorAll('#modes button')];
const bar = document.querySelector('#progress div');
if (params.get('ui') === '0') document.body.classList.add('noui');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('capture') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isPhone ? 1.4 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = quality === 'high';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9eef3');
scene.fog = new THREE.Fog('#e4e9ed', 80, 700);

// ---- room + interior (separate modules)
const room = buildRoom(renderer, { quality });
scene.add(room.group);
const interior = buildInterior(room, { quality });
scene.add(interior.group);
applyFinalLighting(renderer, scene, room, { quality });
const sky = room.group.getObjectByName('sky');
const ground = room.group.children.find((o) => o.geometry && o.geometry.type === 'PlaneGeometry' && o.position.y < -1);

// ---- cameras
const eye = new THREE.PerspectiveCamera(62, 1, 0.05, 1500);
const walk = new Walk(eye, [...room.colliders, ...interior.colliders], window);

// Plan camera: orthographic, looking straight down, framed so that plan.png pixels map 1:1 onto the model.
const IMG_W = 1750, IMG_H = 1325;
const xmin = (0 - ORIGIN.px) / PX_PER_M, xmax = (IMG_W - ORIGIN.px) / PX_PER_M;
const zmin = (0 - ORIGIN.py) / PX_PER_M, zmax = (IMG_H - ORIGIN.py) / PX_PER_M;
const planCam = new THREE.OrthographicCamera(-(xmax - xmin) / 2, (xmax - xmin) / 2, (zmax - zmin) / 2, -(zmax - zmin) / 2, 0.1, 100);
planCam.position.set((xmin + xmax) / 2, 40, (zmin + zmax) / 2);
planCam.up.set(0, 0, -1);
planCam.lookAt((xmin + xmax) / 2, 0, (zmin + zmax) / 2);
planCam.layers.enable(1);
const cut = [new THREE.Plane(new THREE.Vector3(0, -1, 0), room.PLAN_CUT)];

// Fixed comparison camera: ?cam=x,y,z,tx,ty,tz,fov (used for the side-by-side checks against the renders)
const fixedCam = params.has('cam') ? params.get('cam').split(',').map(Number) : null;
const composer = createComposer(renderer, scene, eye, { quality });

// ---- modes
const tour = new Tour(eye, scene, canvas, {
  label: document.getElementById('tourLabel'), links: document.getElementById('tourLinks'), menu: document.getElementById('tourMenu'),
  menuButton: document.getElementById('tourMenuBtn'), map: document.getElementById('tourMap'), planImage: planImg,
  spinButton: document.getElementById('tourSpin'), gyroButton: document.getElementById('tourGyro'),
});
let mode = ['walk', 'plan', 'tour'].includes(params.get('view')) ? params.get('view') : 'tour';
let planRect = { x: 0, y: 0, w: 1, h: 1 };

function layout() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  if (composer) composer.setSize(w, h);
  eye.aspect = w / h;
  eye.fov = w < h ? 72 : 62;
  eye.updateProjectionMatrix();
  // letterbox the plan into the viewport, leaving room for header and slider
  const padTop = 64, padBottom = 96, pad = 16;
  const aw = w - 2 * pad, ah = h - padTop - padBottom;
  const s = Math.min(aw / IMG_W, ah / IMG_H);
  planRect = { w: IMG_W * s, h: IMG_H * s, x: (w - IMG_W * s) / 2, y: padTop + (ah - IMG_H * s) / 2 };
  Object.assign(planImg.style, { left: planRect.x + 'px', top: planRect.y + 'px', width: planRect.w + 'px', height: planRect.h + 'px' });
}
window.addEventListener('resize', layout);
layout();

function setMix(v) { planImg.style.opacity = String(1 - v); }
mix.addEventListener('input', () => setMix(+mix.value));
setMix(params.has('mix') ? +params.get('mix') : +mix.value);
if (params.has('mix')) mix.value = params.get('mix');

const baseLabel = '120 м² · 4 бөлме';
function applyMode() {
  document.body.classList.toggle('walk', mode === 'walk');
  document.body.classList.toggle('tour', mode === 'tour');
  modeButtons.forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  walk.enabled = mode !== 'tour';
  tour.baseFov = window.innerWidth < window.innerHeight ? 82 : 70;
  tour.setEnabled(mode === 'tour');
  if (mode === 'tour') tour.refresh(); else document.getElementById('tourLabel').textContent = baseLabel;
  layout();
}
function setMode(m) {
  if (m === mode) return;
  fade.classList.remove('out');
  setTimeout(() => { mode = m; applyMode(); fade.classList.add('out'); }, 450);
}
modeButtons.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
walk.onFirstMove = (d) => { if (mode === 'plan' && d > 0) setMode('walk'); };
applyMode();
if (params.has('t')) walk.setProgress(+params.get('t'));
tour.goTo(tour.idx[params.get('node')] ?? tour.idx['living-door'], { jump: true }); // the tour opens in the living room, facing the window
setTimeout(() => document.getElementById('tourHint').classList.add('gone'), 9000);

// ---- loop
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  const w = window.innerWidth, h = window.innerHeight;
  if (mode === 'walk' || mode === 'tour') {
    if (mode === 'walk') walk.update(dt); else tour.update(dt);
    if (fixedCam) {
      eye.position.set(fixedCam[0], fixedCam[1], fixedCam[2]);
      eye.lookAt(fixedCam[3], fixedCam[4], fixedCam[5]);
      if (eye.fov !== fixedCam[6]) { eye.fov = fixedCam[6]; eye.updateProjectionMatrix(); }
    }
    interior.updateLights(eye.position);
    bar.style.width = (walk.t * 100).toFixed(1) + '%';
    sky.visible = ground.visible = true;
    scene.background.set('#e9eef3');
    renderer.clippingPlanes = [];
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    if (composer) composer.render(); else renderer.render(scene, eye);
  } else {
    sky.visible = ground.visible = false;
    scene.background.set('#f3f0ea');
    renderer.clippingPlanes = cut;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.setClearColor('#f3f0ea');
    renderer.clear();
    const r = planRect;
    renderer.setScissorTest(true);
    renderer.setScissor(r.x, h - r.y - r.h, r.w, r.h);
    renderer.setViewport(r.x, h - r.y - r.h, r.w, r.h);
    scene.background.set('#ffffff');
    renderer.render(scene, planCam);
    renderer.setScissorTest(false);
  }
  requestAnimationFrame(frame);
}
frame();
requestAnimationFrame(() => { fade.classList.add('out'); fade.classList.add('ready'); });
window.__ready = true;
