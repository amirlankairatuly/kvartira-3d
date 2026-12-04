// Virtual tour: fixed viewpoints you move between by clicking floor markers, the room list or the
// mini-map; at every viewpoint you look around freely (drag) and zoom (wheel / pinch).
import * as THREE from 'three';
import { PX_PER_M, ORIGIN } from '../room/plan-data.js';

const EYE = 1.6;
// Viewpoints in metres (plan coordinates). `look` = where the camera faces on arrival by jump.
const NODES = [
  { id: 'entry', name: 'Кіреберіс', p: [-1.0, 6.9], look: [-0.4, 7.5] },
  { id: 'living-door', name: 'Қонақ бөлме · кіреберіс жақ', p: [0.7, 6.4], look: [2.4, 0] },
  { id: 'living', name: 'Қонақ бөлме', p: [1.2, 4.2], look: [4.3, 3.6] },
  { id: 'living-window', name: 'Қонақ бөлме · терезе', p: [1.6, 1.3], look: [0.2, 4.2] },
  { id: 'kitchen', name: 'Асүй', p: [-0.35, 1.4], look: [-3.9, 2.2] },
  { id: 'kitchen-2', name: 'Асүй · үстел', p: [-0.4, 3.0], look: [-3.4, 0.6] },
  { id: 'living-hall', name: 'Қонақ бөлме · холл жақ', p: [3.0, 5.8], look: [0.2, 4.1] },
  { id: 'living-bath', name: 'Қонақ бөлме · ванна есігі', p: [1.43, 6.9], look: [1.4, 9.0] },
  { id: 'bath', name: 'Ванна бөлмесі', p: [1.3, 8.3], look: [0.35, 8.25] },
  { id: 'wardrobe', name: 'Гардероб (кіреберіс)', p: [-1.1, 5.2], look: [-0.2, 4.3] },
  { id: 'wc', name: 'Дәретхана және кір жуу', p: [-2.45, 5.45], look: [-3.8, 6.4] },
  { id: 'hall', name: 'Холл', p: [5.0, 5.4], look: [5.7, 6.0] },
  { id: 'kids-door', name: 'Балалар бөлмесі · есік', p: [5.2, 2.75], look: [6.5, 1.2] },
  { id: 'kids-mid', name: 'Балалар бөлмесі', p: [6.5, 2.39], look: [8.7, 2.5] },
  { id: 'kids', name: 'Балалар бөлмесі · терезе', p: [7.4, 1.6], look: [5.0, 1.5] },
  { id: 'loggia', name: 'Лоджия', p: [9.5, 1.3], look: [9.65, 3.0] },
  { id: 'guest', name: 'Қонақ жатын бөлмесі', p: [6.6, 4.7], look: [8.5, 6.2] },
  { id: 'wardrobe-2', name: 'Гардероб (жатын бөлме)', p: [5.15, 7.4], look: [3.0, 7.4] },
  { id: 'bath-2', name: 'Ванна бөлмесі (жатын бөлме)', p: [4.05, 8.75], look: [5.3, 9.7] },
  { id: 'bedroom', name: 'Негізгі жатын бөлме', p: [6.75, 7.5], look: [8.4, 9.8] },
  { id: 'bedroom-2', name: 'Негізгі жатын бөлме · теледидар', p: [6.8, 8.6], look: [9.0, 6.6] },
];
// Straight, obstacle-free links between viewpoints.
const LINKS = [
  ['entry', 'living-door'], ['entry', 'wardrobe'], ['wardrobe', 'wc'],
  ['living-door', 'living'], ['living-door', 'living-bath'], ['living-door', 'living-hall'], ['living-bath', 'bath'],
  ['living', 'living-window'], ['living', 'living-hall'], ['living-window', 'kitchen'], ['kitchen', 'kitchen-2'],
  ['living-hall', 'hall'], ['hall', 'kids-door'], ['kids-door', 'kids-mid'], ['kids-mid', 'kids'], ['kids', 'loggia'],
  ['hall', 'guest'], ['hall', 'wardrobe-2'], ['wardrobe-2', 'bath-2'], ['wardrobe-2', 'bedroom'], ['bedroom', 'bedroom-2'],
];
// Room list for the menu: one entry per room.
const ROOMS = ['entry', 'living', 'kitchen', 'bath', 'wardrobe', 'wc', 'hall', 'kids', 'loggia', 'guest', 'bedroom', 'wardrobe-2', 'bath-2'];

const yawTo = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Tour {
  constructor(camera, scene, dom, ui) {
    this.camera = camera;
    this.dom = dom;
    this.ui = ui;
    this.enabled = false;
    this.idx = Object.fromEntries(NODES.map((n, i) => [n.id, i]));
    this.adj = NODES.map(() => []);
    for (const [a, b] of LINKS) { this.adj[this.idx[a]].push(this.idx[b]); this.adj[this.idx[b]].push(this.idx[a]); }
    this.current = 0;
    this.queue = [];
    this.pos = new THREE.Vector2(...NODES[0].p);
    this.yaw = yawTo(NODES[0].p, NODES[0].look);
    this.yawGoal = null;
    this.pitch = -0.05;
    this.fov = 70;
    this.baseFov = 70;
    this.spin = false;          // slow automatic 360° turn
    this.gyro = null;           // { q: device quaternion, yaw0: yaw offset } while the phone's motion sensor drives the view

    // floor markers
    this.group = new THREE.Group();
    this.group.name = 'tourMarkers';
    this.group.visible = false;
    const ringGeo = new THREE.RingGeometry(0.16, 0.23, 40); ringGeo.rotateX(-Math.PI / 2);
    const dotGeo = new THREE.CircleGeometry(0.09, 28); dotGeo.rotateX(-Math.PI / 2);
    const hitGeo = new THREE.CircleGeometry(0.42, 20); hitGeo.rotateX(-Math.PI / 2);
    this.markers = NODES.map((n, i) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false, fog: false });
      const ring = new THREE.Mesh(ringGeo, mat), dot = new THREE.Mesh(dotGeo, mat);
      const hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hit.userData.node = i;
      g.add(ring, dot, hit);
      g.position.set(n.p[0], 0.03, n.p[1]);
      g.userData = { mat, hit };
      ring.renderOrder = dot.renderOrder = 6;
      this.group.add(g);
      return g;
    });
    scene.add(this.group);
    this.ray = new THREE.Raycaster();
    this.hover = -1;
    this.time = 0;

    this.bind();
    this.buildMenu();
    this.arrive(0, true);
  }

  // ---------- input
  bind() {
    const dom = this.dom;
    let drag = null, pinch = null;
    const ptr = new Map();
    dom.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      ptr.set(e.pointerId, [e.clientX, e.clientY]);
      dom.setPointerCapture(e.pointerId);
      if (ptr.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      if (ptr.size === 2) { const p = [...ptr.values()]; pinch = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); drag = null; }
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 2 && pinch) {
        const p = [...ptr.values()], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
        this.zoom((pinch - d) * 0.12); pinch = d;
        return;
      }
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true;
        const k = (this.fov / 70) * 0.0042;          // slower when zoomed in
        this.yaw += dx * k; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + dy * k));   // up to the ceiling, down to the floor
        this.yawGoal = null;
        if (drag.moved) this.setSpin(false);
        if (this.gyro) this.gyro.yaw0 += dx * k;   // with the sensor on, dragging turns the whole view
        drag.x = e.clientX; drag.y = e.clientY;
      } else this.pick(e.clientX, e.clientY, false);
    });
    const up = (e) => {
      if (!this.enabled) return;
      ptr.delete(e.pointerId);
      if (drag && !drag.moved) this.pick(e.clientX, e.clientY, true);
      drag = null; if (ptr.size < 2) pinch = null;
    };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    window.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      this.zoom(e.ctrlKey ? e.deltaY * 0.6 : (e.deltaMode === 1 ? e.deltaY * 2 : e.deltaY * 0.06));
    }, { passive: true });
    let lastScale = 1;
    window.addEventListener('gesturestart', () => { lastScale = 1; });
    window.addEventListener('gesturechange', (e) => { if (!this.enabled) return; this.zoom(-(e.scale - lastScale) * 40); lastScale = e.scale; });
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.key === 'ArrowLeft') this.yaw += 0.2;
      if (e.key === 'ArrowRight') this.yaw -= 0.2;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.stepForward();
    });
  }

  zoom(d) { this.fov = Math.max(32, Math.min(92, this.fov + d)); }

  setSpin(on) { this.spin = on; if (this.ui.spinButton) this.ui.spinButton.classList.toggle('on', on); }

  // Phone motion sensor: look around by turning the phone. iOS asks for permission on the tap.
  async toggleGyro() {
    const btn = this.ui.gyroButton;
    if (this.gyro) { window.removeEventListener('deviceorientation', this.gyro.handler); this.gyro = null; btn.classList.remove('on'); return; }
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return;
      }
    } catch (e) { return; }
    const zee = new THREE.Vector3(0, 0, 1), euler = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
    const g = { q: null, yaw0: null, handler: null };
    g.handler = (e) => {
      if (e.alpha === null) return;
      const rad = Math.PI / 180, orient = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * rad;
      euler.set(e.beta * rad, e.alpha * rad, -e.gamma * rad, 'YXZ');
      const q = new THREE.Quaternion().setFromEuler(euler).multiply(q1).multiply(q0.setFromAxisAngle(zee, -orient));
      if (g.yaw0 === null) { // keep facing the way we were when the sensor was switched on
        const d = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
        g.yaw0 = this.yaw - Math.atan2(-d.x, -d.z);
      }
      g.q = q;
    };
    window.addEventListener('deviceorientation', g.handler);
    this.gyro = g; this.setSpin(false); btn.classList.add('on');
  }

  // go to the linked viewpoint that lies closest to where the camera is facing
  stepForward() {
    let best = -1, bestA = 0.9;
    for (const j of this.adj[this.current]) {
      const a = Math.abs(wrap(yawTo(NODES[this.current].p, NODES[j].p) - this.yaw));
      if (a < bestA) { bestA = a; best = j; }
    }
    if (best >= 0) this.goTo(best);
  }

  pick(cx, cy, click) {
    if (this.queue.length) return;
    const r = this.dom.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const hits = this.ray.intersectObjects(this.markers.filter((m) => m.visible).map((m) => m.userData.hit), false);
    const node = hits.length ? hits[0].object.userData.node : -1;
    this.hover = node;
    this.dom.style.cursor = node >= 0 ? 'pointer' : 'grab';
    if (click && node >= 0) this.goTo(node);
  }

  // ---------- movement
  path(from, to) { // breadth-first search over the links
    const prev = new Map([[from, -1]]), q = [from];
    while (q.length) {
      const a = q.shift();
      if (a === to) break;
      for (const b of this.adj[a]) if (!prev.has(b)) { prev.set(b, a); q.push(b); }
    }
    const out = [];
    for (let a = to; a !== -1 && a !== undefined; a = prev.get(a)) out.unshift(a);
    return out;
  }

  goTo(i, { jump = false } = {}) {
    if (i === this.current && !this.queue.length) return;
    if (jump) { this.queue = []; this.pos.set(...NODES[i].p); this.arrive(i, true); return; }
    const from = this.queue.length ? this.queue[0] : this.current;
    const p = this.path(from, i);
    this.queue = this.queue.length ? [this.queue[0], ...p.slice(1)] : p.slice(1);
    this.finalLook = this.adj[this.current].includes(i) && !this.queue.slice(1).length ? null : NODES[i].look;
    this.refresh();
  }

  arrive(i, faceLook) {
    this.current = i;
    if (faceLook) { this.yaw = yawTo(NODES[i].p, NODES[i].look); this.yawGoal = null; }
    this.refresh();
  }

  update(dt) {
    this.time += dt;
    if (this.queue.length) {
      const target = new THREE.Vector2(...NODES[this.queue[0]].p);
      const to = target.clone().sub(this.pos), d = to.length();
      this.yawGoal = d > 0.3 ? Math.atan2(-to.x, -to.y) : this.yawGoal;
      const step = 2.4 * dt * Math.min(1, 0.35 + d);   // ease out near the viewpoint
      if (d <= step || d < 0.02) {
        this.pos.copy(target);
        const i = this.queue.shift();
        this.current = i;
        if (!this.queue.length) { if (this.finalLook) this.yawGoal = yawTo(NODES[i].p, this.finalLook); this.refresh(); }
      } else this.pos.add(to.multiplyScalar(step / d));
    }
    if (this.spin && !this.queue.length) this.yaw -= dt * 0.22;       // one full turn in about half a minute
    if (this.yawGoal !== null && !this.gyro) {
      const diff = wrap(this.yawGoal - this.yaw);
      this.yaw += diff * (1 - Math.exp(-dt * 3.2));
      if (Math.abs(diff) < 0.002 && !this.queue.length) this.yawGoal = null;
    }
    const cam = this.camera;
    cam.position.set(this.pos.x, EYE, this.pos.y);
    cam.rotation.order = 'YXZ';
    if (this.gyro && this.gyro.q) {
      cam.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.gyro.yaw0)).multiply(this.gyro.q);
      const d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      this.yaw = Math.atan2(-d.x, -d.z);                                 // keeps the mini-map cone and "forward" in step
    } else cam.rotation.set(this.pitch, this.yaw, 0);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov += (this.fov - cam.fov) * (1 - Math.exp(-dt * 10)); cam.updateProjectionMatrix(); }
    // markers: only the linked viewpoints, gently pulsing; the hovered one is brighter
    const moving = this.queue.length > 0;
    this.markers.forEach((m, i) => {
      m.visible = !moving && this.adj[this.current].includes(i);
      if (!m.visible) return;
      const s = 1 + 0.07 * Math.sin(this.time * 2.4 + i);
      m.scale.set(s, 1, s);
      m.userData.mat.opacity = i === this.hover ? 1 : 0.7;
    });
    this.drawMap();
  }

  setEnabled(on) {
    this.enabled = on;
    this.group.visible = on;
    this.dom.style.cursor = on ? 'grab' : '';
    if (on) { this.fov = this.baseFov; this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix(); }
    else this.setSpin(false);
  }

  // ---------- interface: room name, linked viewpoints, room menu, mini-map
  buildMenu() {
    const { menu } = this.ui;
    menu.innerHTML = '';
    for (const id of ROOMS) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = NODES[this.idx[id]].name.split(' · ')[0]; b.dataset.node = id;
      b.addEventListener('click', () => { this.goTo(this.idx[id]); this.ui.menu.classList.remove('open'); });
      menu.appendChild(b);
    }
    this.ui.menuButton.addEventListener('click', () => menu.classList.toggle('open'));
    if (this.ui.spinButton) this.ui.spinButton.addEventListener('click', () => this.setSpin(!this.spin));
    if (this.ui.gyroButton) {
      const touch = 'ontouchstart' in window && typeof DeviceOrientationEvent !== 'undefined';
      this.ui.gyroButton.hidden = !touch;
      this.ui.gyroButton.addEventListener('click', () => this.toggleGyro());
    }
    this.ui.map.addEventListener('click', (e) => {
      const r = this.ui.map.getBoundingClientRect(), s = this.ui.map.width / r.width;
      const mx = (e.clientX - r.left) * s, my = (e.clientY - r.top) * s;
      let best = -1, bd = 26 * s;
      NODES.forEach((n, i) => { const [x, y] = this.mapXY(n.p); const d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) this.goTo(best);
    });
  }

  refresh() {
    const { label, links, menu } = this.ui;
    const dest = this.queue.length ? this.queue[this.queue.length - 1] : this.current;
    label.textContent = NODES[dest].name;
    links.innerHTML = '';
    if (!this.queue.length) for (const j of this.adj[this.current]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = NODES[j].name;
      b.addEventListener('click', () => this.goTo(j));
      links.appendChild(b);
    }
    const room = NODES[dest].name.split(' · ')[0];
    for (const b of menu.children) b.classList.toggle('on', b.textContent === room);
  }

  mapXY(p) { // plan pixels of assets/plan.png scaled to the map canvas, cropped to the flat
    const c = this.ui.map, crop = { x: 30, y: 60, w: 1640, h: 1210 };
    const k = c.width / crop.w;
    return [(p[0] * PX_PER_M + ORIGIN.px - crop.x) * k, (p[1] * PX_PER_M + ORIGIN.py - crop.y) * k];
  }

  drawMap() {
    const c = this.ui.map, img = this.ui.planImage;
    if (!this.enabled || !img.complete || !img.naturalWidth) return;
    const key = `${this.pos.x.toFixed(2)},${this.pos.y.toFixed(2)},${this.yaw.toFixed(2)},${this.hover}`;
    if (key === this.mapKey) return;
    this.mapKey = key;
    const g = c.getContext('2d'), crop = { x: 30, y: 60, w: 1640, h: 1210 };
    c.height = Math.round(c.width * crop.h / crop.w);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.globalAlpha = 0.9; g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height); g.globalAlpha = 1;
    const u = c.width / 300;
    g.strokeStyle = 'rgba(42,40,38,0.25)'; g.lineWidth = 1.2 * u;
    for (const [a, b] of LINKS) { const A = this.mapXY(NODES[this.idx[a]].p), B = this.mapXY(NODES[this.idx[b]].p); g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); }
    NODES.forEach((n, i) => {
      const [x, y] = this.mapXY(n.p);
      g.beginPath(); g.arc(x, y, (i === this.current ? 0 : 3.2) * u, 0, 7);
      g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 1.4 * u; g.strokeStyle = '#2a2826'; g.stroke();
    });
    const [x, y] = this.mapXY([this.pos.x, this.pos.y]);
    const a = -this.yaw - Math.PI / 2, half = (this.camera.fov * Math.PI / 180) * 0.6;   // view cone
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, 30 * u, a - half, a + half); g.closePath();
    g.fillStyle = 'rgba(190,110,70,0.3)'; g.fill();
    g.beginPath(); g.arc(x, y, 5 * u, 0, 7); g.fillStyle = '#b5653f'; g.fill(); g.lineWidth = 1.6 * u; g.strokeStyle = '#ffffff'; g.stroke();
  }
}
