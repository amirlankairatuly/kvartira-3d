// Scroll-driven walk at eye height. Wheel, trackpad and touch move a target progress;
// the camera follows it with frame-rate independent damping and is kept out of walls.
import * as THREE from 'three';

export const EYE = 1.6;
const RADIUS = 0.25; // personal space to walls

// Key positions (metres, plan coordinates) and the point the eye looks at.
const KEYS = [
  { p: [-1.9, 6.98], look: [-2.7, 6.85] },   // entrance: bench and textile wall
  { p: [-1.0, 6.8], look: [-1.0, 5.0] },     // towards the wardrobe door
  { p: [-1.03, 6.0], look: [-0.3, 4.5] },
  { p: [-1.1, 5.3], look: [-0.2, 4.2] },     // entrance wardrobe
  { p: [-1.5, 5.27], look: [-3.5, 5.4] },    // WC door
  { p: [-2.45, 5.45], look: [-3.8, 6.4] },   // WC and laundry niche
  { p: [-1.5, 5.27], look: [-0.4, 5.7] },
  { p: [-1.03, 6.0], look: [-0.6, 7.2] },
  { p: [-0.95, 6.95], look: [1.5, 5.2] },
  { p: [-0.6, 6.85], look: [3.0, 2.6] },    // first view into the living room
  { p: [0.75, 6.3], look: [2.4, 0.0] },     // stepping in, window ahead
  { p: [1.0, 4.6], look: [2.4, -1.5] },     // along the TV wall
  { p: [1.35, 2.4], look: [2.4, -2.0] },
  { p: [1.9, 1.3], look: [2.0, -2.0] },     // at the window
  { p: [1.0, 1.15], look: [-2.5, 1.5] },    // turn towards the kitchen
  { p: [-0.3, 1.0], look: [-3.6, 2.3] },    // kitchen: table and kitchen run
  { p: [-0.35, 3.0], look: [-3.4, 0.6] },   // kitchen, diagonal view to the window
  { p: [0.7, 2.4], look: [4.2, 4.4] },      // back into the living room, sofa ahead
  { p: [1.0, 5.0], look: [4.6, 5.9] },
  { p: [1.43, 6.85], look: [1.4, 9.0] },     // bathroom by the living room
  { p: [1.43, 7.6], look: [0.5, 8.4] },
  { p: [1.28, 8.3], look: [0.35, 8.25] },    // vanity and mirror
  { p: [1.3, 8.55], look: [1.0, 10.0] },     // glass-block shower
  { p: [1.43, 7.6], look: [2.6, 6.2] },
  { p: [2.4, 6.3], look: [5.0, 5.8] },
  { p: [3.1, 5.8], look: [5.3, 5.6] },      // towards the hall
  { p: [4.95, 5.6], look: [5.6, 4.0] },     // hall, turning to the children's room
  { p: [5.15, 4.5], look: [5.2, 2.0] },
  { p: [5.15, 3.75], look: [6.0, 1.5] },    // through the door
  { p: [5.2, 2.75], look: [6.5, 1.2] },     // children's room
  { p: [6.3, 2.39], look: [8.7, 2.5] },     // desk and shelves
  { p: [7.4, 1.7], look: [5.0, 1.5] },      // bed and plaster panels
  { p: [8.2, 1.0], look: [9.7, 1.0] },      // door to the loggia
  { p: [9.45, 1.1], look: [9.65, 3.0] },    // loggia: console
  { p: [9.5, 1.45], look: [9.65, 0.0] },    // loggia: freezer and blinds
  { p: [8.2, 1.0], look: [6.4, 2.3] },
  { p: [6.3, 2.39], look: [5.0, 3.0] },
  { p: [5.2, 2.8], look: [5.2, 4.5] },
  { p: [5.15, 3.75], look: [5.3, 5.5] },
  { p: [5.2, 4.75], look: [7.5, 4.9] },     // hall, second bedroom door
  { p: [6.4, 4.8], look: [8.6, 5.9] },      // guest bedroom
  { p: [7.0, 4.4], look: [8.4, 6.5] },
  { p: [6.3, 4.8], look: [5.0, 5.5] },
  { p: [5.2, 5.2], look: [5.25, 7.5] },     // hall, towards the main bedroom
  { p: [5.22, 6.56], look: [5.6, 8.2] },
  { p: [5.15, 7.45], look: [3.0, 7.4] },     // bedroom wardrobe
  { p: [4.3, 7.72], look: [4.15, 9.5] },
  { p: [4.18, 8.3], look: [3.1, 9.2] },      // bathroom of the main bedroom
  { p: [4.0, 8.82], look: [2.9, 9.0] },      // vanity and mosaic
  { p: [3.98, 8.8], look: [5.3, 9.75] },     // free-standing tub
  { p: [4.18, 8.3], look: [5.2, 7.4] },
  { p: [5.3, 7.35], look: [8.4, 9.6] },     // corridor: first view of the bed
  { p: [6.75, 7.45], look: [8.4, 9.9] },    // main bedroom
  { p: [6.9, 8.0], look: [9.3, 6.6] },      // TV wall and mirror
];

export class Walk {
  constructor(camera, colliders, dom) {
    this.camera = camera;
    this.colliders = colliders;
    this.pathPos = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(k.p[0], EYE, k.p[1])), false, 'centripetal');
    this.pathLook = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(k.look[0], 1.45, k.look[1])), false, 'centripetal');
    this.length = this.pathPos.getLength(); // metres; scroll speed is per metre walked
    this.target = 0;
    this.t = 0;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.onFirstMove = null;
    this.bind(dom);
    this.apply(0);
  }

  bind(dom) {
    // every input is converted to metres along the path, so the feel does not depend on the path length
    const move = (metres) => {
      if (this.enabled === false) return;
      const d = metres / this.length;
      const lead = 3 / this.length;        // the target never runs more than 3 m ahead, so the walk stops soon after the fingers do
      this.target = Math.min(1, Math.max(0, Math.min(this.t + lead, Math.max(this.t - lead, this.target + d))));
      if (this.onFirstMove) this.onFirstMove(d);
    };
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey) {                       // trackpad pinch (Chrome / Firefox): spread fingers = walk forward
        move(clamp(-e.deltaY * 0.06, 1.5));
      } else if (e.deltaMode === 1) {        // mouse wheel reporting lines
        move(clamp(e.deltaY * 0.3, 1.5));
      } else {                               // two-finger scroll or a pixel-mode wheel
        const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : 0;
        move(clamp(dy * 0.008, 1.2));
      }
    }, { passive: false });
    // Safari reports trackpad pinch as gesture events instead of ctrl+wheel
    let lastScale = 1;
    dom.addEventListener('gesturestart', (e) => { e.preventDefault(); lastScale = 1; }, { passive: false });
    dom.addEventListener('gesturechange', (e) => { e.preventDefault(); move(clamp((e.scale - lastScale) * 5, 1.5)); lastScale = e.scale; }, { passive: false });
    dom.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });
    // touch screens: one finger drags, two fingers pinch
    let lastY = null, lastDist = null;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onCanvas = (e) => this.enabled !== false && e.target && e.target.tagName === 'CANVAS' && e.target.id === 'gl';
    dom.addEventListener('touchstart', (e) => {
      if (!onCanvas(e)) { lastY = lastDist = null; return; }   // buttons, menus and the mini-map keep their own touch behaviour
      if (e.touches.length >= 2) { lastDist = dist(e.touches); lastY = null; } else { lastY = e.touches[0].clientY; lastDist = null; }
    }, { passive: true });
    dom.addEventListener('touchmove', (e) => {
      if (lastY === null && lastDist === null) return;
      e.preventDefault();
      if (e.touches.length >= 2 && lastDist !== null) { const d = dist(e.touches); move((d - lastDist) * 0.02); lastDist = d; }
      else if (lastY !== null) { const y = e.touches[0].clientY; move((lastY - y) * 0.0225); lastY = y; }
    }, { passive: false });
    dom.addEventListener('touchend', (e) => { lastDist = null; lastY = lastY !== null && e.touches.length === 1 ? e.touches[0].clientY : null; });
    // look around while walking: drag with the mouse; the view drifts back to the path once you walk on
    this.lookYaw = 0; this.lookPitch = 0;
    const canvas = document.getElementById('gl');
    let dragPt = null;
    canvas.addEventListener('pointerdown', (e) => { if (this.enabled === false || !document.body.classList.contains('walk') || e.pointerType === 'touch') return; dragPt = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragPt) return;
      this.lookYaw += (e.clientX - dragPt[0]) * 0.0042;
      this.lookPitch = Math.max(-1.4, Math.min(1.4, this.lookPitch + (e.clientY - dragPt[1]) * 0.0042));
      dragPt = [e.clientX, e.clientY];
    });
    const endDrag = () => { dragPt = null; };
    canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'w', 'W', 'PageDown', ' '].includes(e.key)) move(0.8);
      if (['ArrowDown', 's', 'S', 'PageUp'].includes(e.key)) move(-0.8);
    });
  }

  collide(v) {
    for (let iter = 0; iter < 3; iter++) {
      for (const c of this.colliders) {
        const qx = Math.max(c.x0, Math.min(c.x1, v.x));
        const qz = Math.max(c.z0, Math.min(c.z1, v.z));
        const dx = v.x - qx, dz = v.z - qz;
        const d = Math.hypot(dx, dz);
        if (d < RADIUS) {
          if (d < 1e-6) { v.x += RADIUS; continue; }
          v.x = qx + (dx / d) * RADIUS;
          v.z = qz + (dz / d) * RADIUS;
        }
      }
    }
    return v;
  }

  apply(t) {
    // arc-length along the position path, same curve parameter for the look path
    const u = this.pathPos.getUtoTmapping(t);
    const p = this.pathPos.getPoint(u);
    const l = this.pathLook.getPoint(u);
    this.collide(p);
    this.pos.copy(p);
    this.look.copy(l);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
    if (this.lookYaw || this.lookPitch) {           // add the user's own look direction on top of the path's
      const e = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      e.y += this.lookYaw; e.x = Math.max(-1.5, Math.min(1.5, e.x + this.lookPitch)); e.z = 0;
      this.camera.quaternion.setFromEuler(e);
    }
  }

  update(dt) {
    // follow the target with damping, but never faster than a brisk walk, so a hard flick does not blur past the rooms
    const want = (this.target - this.t) * (1 - Math.exp(-dt * 4.5));
    const maxStep = (4.0 * dt) / this.length;
    this.t += Math.max(-maxStep, Math.min(maxStep, want));
    if (Math.abs(want) > 1e-5 && this.lookYaw !== undefined) {   // walking again: ease the view back onto the path
      const k = Math.exp(-dt * 1.6);
      this.lookYaw = Math.atan2(Math.sin(this.lookYaw), Math.cos(this.lookYaw)) * k; this.lookPitch *= k;
      if (Math.abs(this.lookYaw) < 0.002) this.lookYaw = 0;
      if (Math.abs(this.lookPitch) < 0.002) this.lookPitch = 0;
    }
    if (Math.abs(this.target - this.t) < 1e-6) this.t = this.target;
    this.apply(this.t);
  }

  setProgress(t) { this.target = this.t = t; this.apply(t); }
}
