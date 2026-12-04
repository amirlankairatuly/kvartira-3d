// Interior after the GreenLine Aurora design (living room + kitchen).
//
// Contract with the room module:
//   buildInterior(room) receives what buildRoom() returned:
//     room.zones      — open areas in metres {x0,x1,z0,z1} (living, kitchen, entry, hall)
//     room.colliders  — XZ rectangles the walk camera must not enter
//     room.materials  — the room's materials (the floor finish is swapped here, the geometry is not touched)
//     room.H          — ceiling / door / window heights
//   It returns { group, colliders }.
//
// Coordinates (metres): X to the right on the plan, Z away from the window wall, Y up.
// Living room: X 0 (TV wall) … 4.35 (sofa wall), Z 0 (window wall) … 7.49.
// Kitchen: X −3.95 (kitchen wall) … 0, Z 0 … 4.09.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createInteriorMaterials } from './materials.js';
import * as P from '../room/plan-data.js'; // read-only: door positions for the door finish
import { buildWetRooms } from './wetrooms.js';

const CEIL = 3.0;

export function buildInterior(room, { quality = 'high' } = {}) {
  const small = quality !== 'high';
  const M = createInteriorMaterials(small);
  const group = new THREE.Group();
  group.name = 'interior';
  const colliders = [];
  const H = room.H.ceiling ?? CEIL;

  // ---------- helpers
  const box = (mat, x0, x1, y0, y1, z0, z1, r = 0, parent = group) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, small ? 2 : 4, Math.min(r, w / 2, h / 2, d / 2) - 1e-4) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const mesh = (geo, mat, parent = group) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const collide = (x0, x1, z0, z1) => colliders.push({ x0, x1, z0, z1 });
  const rod = (mat, a, b, r) => { // cylinder between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const m = mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    m.castShadow = false;
    return m;
  };
  // Lamps are only described here; a small fixed pool of real lights follows the camera (see updateLights),
  // so the cost stays the same however many lamps the flat has. That is what keeps phones smooth.
  const lampSpecs = [];
  const lamp = (x, y, z, intensity, dist = 6, color = '#ffd9ad') => {
    lampSpecs.push({ pos: new THREE.Vector3(x, y, z), intensity, dist, color: new THREE.Color(color), d: 0 });
  };

  // prism with rounded vertical edges only (cabinet bodies), footprint x0..x1 × z0..z1
  const prism = (mat, x0, x1, y0, y1, z0, z1, r) => {
    const w = x1 - x0, d = z1 - z0;
    const sh = new THREE.Shape();
    const rr = Math.min(r, w / 2 - 1e-3, d / 2 - 1e-3);
    sh.moveTo(rr, 0); sh.lineTo(w - rr, 0); sh.quadraticCurveTo(w, 0, w, rr);
    sh.lineTo(w, d - rr); sh.quadraticCurveTo(w, d, w - rr, d);
    sh.lineTo(rr, d); sh.quadraticCurveTo(0, d, 0, d - rr);
    sh.lineTo(0, rr); sh.quadraticCurveTo(0, 0, rr, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 });
    g.rotateX(Math.PI / 2);            // shape y → z, extrusion → −y
    g.translate(x0, y1, z0);
    return mesh(g, mat);
  };
  // additive light-spill plane on a wall facing ±X; the bright edge of the gradient is `from`
  const spill = (mat, x, y0, y1, z0, z1, facing, from = 'top') => {
    const g = new THREE.PlaneGeometry(1, 1);
    const m = new THREE.Mesh(g, mat);
    m.scale.set(Math.abs(z1 - z0), y1 - y0, 1);
    m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
    m.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (from === 'left' || from === 'right') {
      g.rotateZ(from === 'left' ? -Math.PI / 2 : Math.PI / 2);
      m.scale.set(Math.abs(z1 - z0), y1 - y0, 1);
    }
    m.renderOrder = 3;
    group.add(m);
    return m;
  };
  // soft contact shadow on the floor (cheap grounding for furniture)
  const contact = (x0, x1, z0, z1, y = 0.004, strength = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.contact);
    m.rotation.x = -Math.PI / 2;
    m.scale.set((x1 - x0) * 1.25, (z1 - z0) * 1.25, 1);
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.renderOrder = 1;
    group.add(m);
  };

  // ---------- finishes on the room's own surfaces (geometry unchanged)
  {
    const fm = room.materials.floor;
    const t = M.floor;
    const [tw, th] = t.userData.tile;
    t.repeat.set(1.44 / tw, 4.8 / th); // room floor UVs are in 1.44 m × 4.8 m units
    t.anisotropy = fm.map ? fm.map.anisotropy : 8;
    fm.map = t;
    fm.roughnessMap = null;
    fm.roughness = 0.5;
    fm.needsUpdate = true;
    room.materials.wall.color.set('#efe3d0');     // warm beige paint
    room.materials.ceiling.color.set('#fbf6ec');
    room.materials.skirting.color.set('#e8dcc8');
    const cables = room.group.getObjectByName('cable'); // bare ceiling cables are now covered by fixtures
    if (cables) cables.visible = false;
  }

  // =====================================================================
  // LIVING ROOM
  // =====================================================================
  const RUG_Y = 0.012;
  box(M.rug, 0.72, 3.9, 0, RUG_Y, 1.75, 5.5);

  // ---- TV wall (X = 0 face, Z 2.72 … 6.06)
  const TZ0 = 2.72, TZ1 = 6.06, UY0 = 0.66, UY1 = 2.17;
  box(M.stone, 0, 0.02, 0, H, TZ0, TZ1);
  box(M.glow, 0.02, 0.035, H - 0.022, H - 0.008, TZ0, TZ1);               // LED cove
  spill(M.spillWarm, 0.0215, H - 0.75, H, TZ0, TZ1, 1);
  // console standing on the floor, full length
  box(M.oakLight, 0.02, 0.5, 0.0, 0.39, 2.78, 6.02);
  box(M.oakLight, 0.02, 0.515, 0.39, 0.41, 2.77, 6.03);
  for (const z of [3.59, 4.4, 5.21]) box(M.shadow, 0.5, 0.5015, 0.02, 0.385, z - 0.002, z + 0.002);
  box(M.shadow, 0.5, 0.5015, 0.0, 0.02, 2.78, 6.02);
  collide(0, 0.52, 2.78, 6.02);
  contact(0.3, 0.75, 2.8, 6.0, RUG_Y + 0.003);
  // rounded cream cabinet (window side)
  prism(M.stoneLight, 0.02, 0.42, UY0, UY1, 2.78, 3.18, 0.13);
  box(M.shadow, 0.42, 0.4215, UY0, UY1, 2.979, 2.981);
  // TV block: stone panels, rounded ends, inset 65" TV
  prism(M.stoneLight, 0.02, 0.36, UY0, UY1, 3.225, 4.925, 0.1);
  for (const z of [3.335, 4.815]) box(M.shadow, 0.36, 0.3615, UY0, UY1, z - 0.0015, z + 0.0015);
  box(M.shadow, 0.36, 0.3615, 1.775, 1.778, 3.335, 4.815);
  box(M.blackMetal, 0.36, 0.378, 0.9, 1.745, 3.345, 4.805);
  box(M.tv, 0.378, 0.38, 0.915, 1.73, 3.36, 4.79);
  // black vertical lines: a pair between the cabinets, a single one by the shelves
  for (const z of [3.192, 3.212, 5.29]) box(M.blackMetal, 0.02, 0.03, 0.41, H, z - 0.004, z + 0.004);
  // dark floating shelves with objects
  for (const y of [0.98, 1.4, 1.8]) box(M.blackMetal, 0.02, 0.3, y, y + 0.018, 4.965, 5.27);
  {
    const vase = mesh(new THREE.SphereGeometry(0.07, 20, 14), M.darkCeramic);
    vase.scale.y = 1.2; vase.position.set(0.16, 1.9, 5.1);
    for (let i = 0; i < 7; i++) {
      const tip = [0.16 + Math.sin(i * 1.7) * 0.1, 2.12 + (i % 3) * 0.06, 5.1 + Math.cos(i * 1.7) * 0.12];
      rod(M.bark, [0.16, 1.95, 5.1], tip, 0.0025);
      const bud = mesh(new THREE.SphereGeometry(0.02, 6, 5), new THREE.MeshStandardMaterial({ color: '#7a3b33', roughness: 0.8 }));
      bud.position.set(...tip); bud.scale.set(1.5, 0.8, 1.5); bud.castShadow = false;
    }
    mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.09, 16), M.glass).position.set(0.15, 1.463, 5.08);
    for (let i = 0; i < 3; i++) box(i % 2 ? M.veneer : M.darkCeramic, 0.05, 0.24, 0.998 + i * 0.022, 1.018 + i * 0.022, 4.99 + i * 0.01, 5.2 - i * 0.02);
    const arch = mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 20, Math.PI), M.ceramic);
    arch.rotation.y = Math.PI / 2; arch.position.set(0.15, 1.064, 5.16);
  }
  // display cabinet: cream rounded body, walnut cubbies lit from above
  {
    prism(M.stoneLight, 0.02, 0.4, UY0, UY1, 5.315, 5.44, 0.06);
    prism(M.stoneLight, 0.02, 0.4, UY0, UY1, 5.92, 6.015, 0.06);
    box(M.walnut, 0.02, 0.1, UY0, UY1, 5.43, 5.93);
    const x0 = 0.1, x1 = 0.405, y0 = UY0 + 0.02, y1 = UY1 - 0.02, z0 = 5.43, z1 = 5.93, t = 0.02;
    box(M.walnut, x0, x1, y0, y1, z0, z0 + t);
    box(M.walnut, x0, x1, y0, y1, z1 - t, z1);
    box(M.walnut, x0, x1, y0, y1, (z0 + z1) / 2 - t / 2, (z0 + z1) / 2 + t / 2);
    const ch = (y1 - y0 - t) / 4;
    for (let i = 0; i <= 4; i++) box(M.walnut, x0, x1, y0 + i * ch, y0 + i * ch + t, z0, z1);
    for (let i = 0; i < 4; i++) for (const [a, b] of [[z0 + t, (z0 + z1) / 2 - t / 2], [(z0 + z1) / 2 + t / 2, z1 - t]]) {
      const p = mesh(new THREE.PlaneGeometry(b - a, ch - t), M.niche);
      p.rotation.y = Math.PI / 2;
      p.position.set(x0 + 0.004, y0 + t + i * ch + (ch - t) / 2, (a + b) / 2);
      p.castShadow = false;
      box(M.glow, x0 + 0.02, x1 - 0.03, y0 + (i + 1) * ch - 0.004, y0 + (i + 1) * ch, a + 0.01, b - 0.01);
    }
  }

  // ---- sofa wall (X = 4.352 face): veneer panelling with recessed arch slots, lit slat panels
  const SX = 4.352;
  {
    const PT = 0.035;                 // panel thickness = depth of the recesses
    const u0 = 0.62, uA = 3.2;        // panel with the slots runs from the curtain to the first slat field
    const sh = new THREE.Shape();
    sh.moveTo(u0, 0); sh.lineTo(uA, 0); sh.lineTo(uA, H); sh.lineTo(u0, H); sh.closePath();
    const hang = (a, b, vb) => { const r = (b - a) / 2, p = new THREE.Path(); p.moveTo(a, H - 0.001); p.lineTo(a, vb + r); p.absarc(a + r, vb + r, r, Math.PI, Math.PI * 2, false); p.lineTo(b, H - 0.001); p.closePath(); return p; };
    const stand = (a, b, vt) => { const r = (b - a) / 2, p = new THREE.Path(); p.moveTo(a, 0.001); p.lineTo(a, vt - r); p.absarc(a + r, vt - r, r, Math.PI, 0, true); p.lineTo(b, 0.001); p.closePath(); return p; };
    sh.holes.push(hang(0.82, 1.14, 2.15), stand(1.3, 1.62, 2.25), hang(1.78, 2.2, 1.4));
    const g = new THREE.ExtrudeGeometry(sh, { depth: PT, bevelEnabled: false, curveSegments: 24 });
    g.rotateY(-Math.PI / 2);          // shape x → world z, extrusion → −x (into the room)
    g.translate(SX, 0, 0);
    mesh(g, M.veneer);
    box(M.veneerDeep, SX - 0.002, SX, 0, H, u0, uA);                       // back of the recesses
    // two round fabric sconces inside the standing arch
    for (const y of [1.66, 1.99]) {
      const d = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 36), M.fabricTan);
      d.rotation.z = Math.PI / 2; d.position.set(SX - 0.03, y, 1.46);
      const k = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20), M.blackMetal);
      k.rotation.z = Math.PI / 2; k.position.set(SX - 0.06, y, 1.46);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), M.spillRadial);
      halo.rotation.y = -Math.PI / 2; halo.position.set(SX - 0.006, y, 1.46); halo.renderOrder = 3;
      group.add(halo);
    }
    // plain veneer fields and the two lit slat fields
    const fields = [[3.2, 3.7, 'slats'], [3.7, 4.5, 'plain'], [4.5, 4.86, 'slats'], [4.86, 5.12, 'plain']];
    for (const [a, b, kind] of fields) {
      if (kind === 'plain') { box(M.veneer, SX - PT, SX, 0, H, a, b); continue; }
      box(M.glowSoft, SX - 0.004, SX, 0, H, a, b);                          // luminous back
      const n = Math.round((b - a) / 0.05), w = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const s = mesh(new THREE.CylinderGeometry(0.019, 0.019, H - 0.01, 10, 1, false, Math.PI, Math.PI), M.veneer);
        s.position.set(SX - 0.012, H / 2, a + (i + 0.5) * w);
        s.castShadow = false;
      }
      for (const z of [a, b]) box(M.glow, SX - 0.03, SX - 0.004, 0.02, H - 0.02, z - 0.005, z + 0.005);
      // light spilling onto the neighbouring panels
      spill(M.spillWarm, SX - PT - 0.002, 0, H, a - 0.42, a, -1, 'left');
      spill(M.spillWarm, SX - PT - 0.002, 0, H, b, b + 0.42, -1, 'right');
      lamp(SX - 0.5, 1.6, (a + b) / 2, 0.9, 3.2, '#ffd9ac');
    }
  }

  // ---- L-sofa: low, deep, blocky modules in beige weave; chaise towards the window
  {
    const xb = 4.31, xf = 3.3, zA = 2.45, zB = 4.95, sh = 0.42;
    const blk = (x0, x1, z0, z1, y0 = 0.05, y1 = sh, r = 0.1) => box(M.sofa, x0, x1, y0, y1, z0, z1, r);
    blk(2.55, xb, 1.55, zA + 0.005);                         // chaise
    blk(xf, xb, zA - 0.005, 3.7);                            // seat 1
    blk(xf, xb, 3.69, zB);                                   // seat 2
    for (const [a, b] of [[1.56, zA], [zA, 3.7], [3.7, zB - 0.01]]) blk(xb - 0.27, xb, a + 0.008, b - 0.008, sh - 0.06, 0.68, 0.09); // low back
    blk(2.57, 3.05, 1.57, 1.86, sh - 0.04, sh + 0.13, 0.06); // small bolster at the chaise end
    box(M.shadow, 2.65, xb - 0.05, 0, 0.06, 1.65, zA);
    box(M.shadow, xf + 0.1, xb - 0.05, 0, 0.06, zA, zB - 0.1);
    contact(2.5, xb, 1.5, zB, RUG_Y + 0.003);
    collide(xf, xb, zA, zB);
    collide(2.55, xb, 1.55, zA);
    const pillow = (z, mat, size, x, lean, yaw = 0) => {
      const c = mesh(new RoundedBoxGeometry(0.15, size, size, 4, 0.07), mat);
      c.position.set(x, sh + size / 2 - 0.03, z);
      c.rotation.z = lean; c.rotation.y = yaw;
      return c;
    };
    pillow(2.0, M.cushionCream, 0.56, xb - 0.36, 0.3, 0.1);
    pillow(3.1, M.cushionCream, 0.56, xb - 0.36, 0.3, -0.05);
    pillow(4.35, M.cushionCream, 0.56, xb - 0.36, 0.3, 0.06);
    pillow(2.62, M.cushionStripe, 0.44, xb - 0.42, 0.34, 0.12);
    pillow(3.75, M.cushionStripe, 0.44, xb - 0.42, 0.34, -0.1);
    pillow(2.28, M.velvetGreen, 0.42, xb - 0.5, 0.4, 0.2);
    pillow(4.62, M.velvetGreen, 0.42, xb - 0.5, 0.4, -0.15);
  }

  // ---- coffee table: thick rounded-triangle glass on two curved walnut pieces
  {
    const cx = 2.3, cz = 3.75, y = 0.4;
    const s = new THREE.Shape();
    const P = [[-0.62, -0.36], [0.68, -0.2], [-0.2, 0.46]];
    const r = 0.2;
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Vector2(...P[i]), b = new THREE.Vector2(...P[(i + 1) % 3]), c = new THREE.Vector2(...P[(i + 2) % 3]);
      const ab = b.clone().sub(a).normalize(), ac = c.clone().sub(a).normalize();
      const p1 = a.clone().add(ac.clone().multiplyScalar(r)), p2 = a.clone().add(ab.clone().multiplyScalar(r));
      if (i === 0) s.moveTo(p1.x, p1.y); else s.lineTo(p1.x, p1.y);
      s.quadraticCurveTo(a.x, a.y, p2.x, p2.y);
    }
    s.closePath();
    const top = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.019, bevelEnabled: false, curveSegments: 16 }), M.glass);
    top.rotation.x = -Math.PI / 2;
    top.position.set(cx, y, cz);
    top.castShadow = false;
    top.renderOrder = 4;
    // base piece: a rounded wedge — wide foot on the floor, rising to a tip under the glass
    const leg = new THREE.Shape();
    leg.moveTo(-0.42, 0);
    leg.quadraticCurveTo(-0.44, 0.2, -0.3, 0.2);
    leg.quadraticCurveTo(-0.1, 0.2, 0.05, 0.3);
    leg.quadraticCurveTo(0.2, 0.4, 0.4, 0.4);
    leg.quadraticCurveTo(0.46, 0.4, 0.44, 0.33);
    leg.quadraticCurveTo(0.25, 0.3, 0.16, 0.16);
    leg.quadraticCurveTo(0.06, 0.0, -0.1, 0.0);
    leg.closePath();
    for (const [rot, ox, oz] of [[0.55, -0.02, -0.05], [0.55 + Math.PI * 0.92, 0.04, 0.05]]) {
      const g = mesh(new THREE.ExtrudeGeometry(leg, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 16 }), M.walnut);
      g.geometry.translate(0, 0, -0.035);
      g.position.set(cx + ox, 0.012, cz + oz);
      g.rotation.y = rot;
      g.scale.y = (y - 0.014) / 0.412;
    }
    contact(cx - 0.55, cx + 0.55, cz - 0.4, cz + 0.4, RUG_Y + 0.003);
    // objects: bottle vase with dried stems, small dark vase
    mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.14, 20), M.darkCeramic).position.set(cx - 0.1, y + 0.09, cz + 0.02);
    for (let i = 0; i < 4; i++) rod(M.bark, [cx - 0.1, y + 0.15, cz + 0.02], [cx - 0.1 + Math.sin(i * 1.5) * 0.07, y + 0.34 + (i % 2) * 0.05, cz + 0.02 + Math.cos(i * 1.5) * 0.06], 0.003);
    const sv = mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshStandardMaterial({ color: '#5a2f24', roughness: 0.4 }));
    sv.position.set(cx + 0.06, y + 0.058, cz + 0.1);
    collide(cx - 0.62, cx + 0.68, cz - 0.42, cz + 0.46);
  }

  // ---- two large knitted ring pendants
  for (const [x, z, y, R, tilt] of [[2.05, 3.3, 2.5, 0.42, 0.07], [2.75, 4.2, 2.38, 0.34, -0.06]]) {
    const ring = mesh(new THREE.TorusGeometry(R, R * 0.4, small ? 14 : 24, small ? 40 : 72), M.pendant);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.y = tilt;
    ring.scale.set(1.12, 1, 0.78);
    ring.position.set(x, y, z);
    const disc = mesh(new THREE.CircleGeometry(R * 0.5, 32), M.glowSoft);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(x, y - 0.03, z);
    disc.castShadow = false;
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3 + 0.4;
      rod(M.blackMetal, [x + Math.cos(a) * R * 1.0, y + R * 0.3, z + Math.sin(a) * R * 0.9], [x, H - 0.03, z], 0.0018);
    }
    mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 20), M.blackMetal).position.set(x, H - 0.012, z);
    lamp(x, y - 0.2, z, 1.3, 5.5, '#ffd6a6');
  }

  // ---- ceiling: two pairs of slim recessed lines along the room
  for (const x of [0.62, 3.72]) for (const dx of [-0.045, 0.045]) box(M.blackMetal, x + dx - 0.007, x + dx + 0.007, H - 0.004, H, 0.75, 6.2);

  // ---- curtains on a ceiling track: sheer across the window, woven linen at the sides
  const curtain = (x0, x1, z, mat, folds, amp, y0 = 0.02) => {
    const w = x1 - x0, h = H - 0.03 - y0;
    const g = new THREE.PlaneGeometry(w, h, Math.max(8, folds * 12), 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + 0.5) * folds * Math.PI * 2) * amp);
    g.computeVertexNormals();
    const m = mesh(g, mat);
    m.position.set((x0 + x1) / 2, y0 + h / 2, z);
    if (mat.transparent) m.castShadow = false;
    return m;
  };
  curtain(0.5, 3.5, 0.44, M.sheer, 26, 0.022);
  curtain(0.04, 0.66, 0.52, M.linen, 7, 0.045);
  curtain(3.36, 3.96, 0.52, M.linen, 7, 0.045);

  // ---- hazy city beyond the window
  {
    const sk = new THREE.Mesh(new THREE.PlaneGeometry(520, 130), M.skyline);
    sk.position.set(0, 18, -150);
    group.add(sk);
  }

  // ---- window corner: sculptural dark green armchair, tree in a ribbed white pot
  {
    const g = new THREE.Group();
    g.position.set(3.5, 0, 1.02);
    g.rotation.y = -0.45; // faces the coffee table
    group.add(g);
    box(M.velvetGreen, -0.37, 0.37, 0.14, 0.44, -0.3, 0.36, 0.13, g);        // seat
    const arcLen = Math.PI * 1.15;
    const bg = new THREE.TorusGeometry(0.27, 0.15, 16, 40, arcLen);
    bg.rotateZ(-Math.PI / 2 - arcLen / 2);
    bg.rotateX(Math.PI / 2);
    bg.scale(1.05, 2.2, 1);
    mesh(bg, M.velvetGreen, g).position.set(0, 0.5, 0.02);
    for (const [x, z] of [[-0.28, 0.3], [0.28, 0.3], [-0.26, -0.24], [0.26, -0.24]]) { // chunky upholstered legs
      const l = mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.2, 16), M.velvetGreen, g);
      l.position.set(x, 0.1, z);
    }
    collide(3.1, 3.92, 0.6, 1.45);
    contact(3.1, 3.9, 0.62, 1.42);
  }
  plant(4.05, 0.34);
  function plant(x, z) {
    const potG = new THREE.CylinderGeometry(0.2, 0.17, 0.44, 48, 1);
    const pp = potG.attributes.position;
    for (let i = 0; i < pp.count; i++) { const a = Math.atan2(pp.getZ(i), pp.getX(i)); const k = 1 + 0.03 * Math.cos(a * 24); pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); }
    potG.computeVertexNormals();
    mesh(potG, M.ceramic).position.set(x, 0.22, z);
    mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.01, 24), M.shadow).position.set(x, 0.43, z);
    contact(x - 0.25, x + 0.25, z - 0.25, z + 0.25);
    const R = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const V = (a, b, c) => new THREE.Vector3(x + a, b, z + c);
    // twisted trunk: two intertwined stems
    const stemA = new THREE.CatmullRomCurve3([V(0.02, 0.42, 0), V(-0.05, 0.75, 0.04), V(0.05, 1.05, -0.03), V(-0.04, 1.35, 0.03), V(-0.1, 1.7, -0.02), V(-0.2, 2.05, -0.02)]);
    const stemB = new THREE.CatmullRomCurve3([V(-0.02, 0.42, 0.02), V(0.05, 0.75, -0.03), V(-0.05, 1.05, 0.04), V(0.05, 1.3, -0.02), V(-0.22, 1.55, 0.22), V(-0.5, 1.85, 0.35)]);
    mesh(new THREE.TubeGeometry(stemA, 40, 0.02, 8), M.bark);
    mesh(new THREE.TubeGeometry(stemB, 40, 0.017, 8), M.bark);
    const tips = [stemA.getPoint(1), stemB.getPoint(1)];
    for (const [curve, t, dir] of [[stemA, 0.78, [-0.35, 0.3, -0.25]], [stemA, 0.62, [-0.15, 0.22, 0.4]], [stemB, 0.7, [-0.4, 0.12, -0.1]]]) {
      const base = curve.getPoint(t);
      const tip = base.clone().add(new THREE.Vector3(...dir));
      rod(M.bark, base.toArray(), tip.toArray(), 0.008);
      tips.push(tip);
    }
    // big glossy leaves in rosettes at every tip
    const ls = new THREE.Shape();
    ls.moveTo(0, 0); ls.bezierCurveTo(0.075, 0.05, 0.075, 0.17, 0, 0.24); ls.bezierCurveTo(-0.075, 0.17, -0.075, 0.05, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(ls, 8);
    leafGeo.rotateX(Math.PI / 2 - 0.25);   // lies almost flat, pointing +Z, slightly raised
    const per = 13, count = tips.length * per;
    const leaves = new THREE.InstancedMesh(leafGeo, M.leaf, count);
    const o = new THREE.Object3D();
    tips.forEach((tip, ti) => {
      for (let k = 0; k < per; k++) {
        o.position.copy(tip).add(new THREE.Vector3(0, (R() - 0.5) * 0.06, 0));
        o.rotation.set((R() - 0.5) * 0.7, (k / per) * Math.PI * 2 + R() * 0.4, (R() - 0.5) * 0.5, 'YXZ');
        const s = 1.0 + R() * 0.6;
        o.scale.set(s, s, s);
        o.updateMatrix();
        leaves.setMatrixAt(ti * per + k, o.matrix);
      }
    });
    leaves.castShadow = true;
    group.add(leaves);
    collide(x - 0.22, x + 0.22, z - 0.22, z + 0.22);
  }

  // ---- indoor AC unit high on the sofa wall near the window
  box(M.lacquer, SX - 0.21, SX, 2.58, 2.88, 0.02, 0.56, 0.03);

  // =====================================================================
  // KITCHEN
  // =====================================================================
  const KX = -3.954; // kitchen wall face
  const D = 0.6;
  const zA = 0.02, zB = 0.62, zC = 3.47, zD = 4.07;
  // tall greige columns at both ends
  for (const [a, b] of [[zA, zB], [zC, zD]]) {
    box(M.greige, KX, KX + D, 0.1, 2.45, a, b);
    box(M.shadow, KX, KX + D - 0.05, 0, 0.1, a, b);
    box(M.shadow, KX + D, KX + D + 0.002, 0.1, 2.45, (a + b) / 2 - 0.002, (a + b) / 2 + 0.002);
    box(M.shadow, KX + D, KX + D + 0.002, 1.72, 1.724, a, b);
  }
  // base run
  box(M.shadow, KX, KX + D - 0.05, 0, 0.1, zB, zC);
  box(M.greige, KX, KX + D - 0.02, 0.1, 0.87, zB, zC);
  const fronts = [[zB, 1.22], [1.22, 2.02], [2.02, 2.62], [2.62, zC]];
  fronts.forEach(([a, b], i) => {
    box(M.greige, KX + D - 0.02, KX + D, 0.1, 0.87, a + 0.002, b - 0.002);
    if (i === 2) { // oven under the hob
      box(M.blackGlass, KX + D, KX + D + 0.004, 0.16, 0.76, a + 0.02, b - 0.02);
      box(M.steel, KX + D + 0.004, KX + D + 0.03, 0.7, 0.715, a + 0.06, b - 0.06);
    }
    if (i === 3) for (const y of [0.36, 0.62]) box(M.shadow, KX + D, KX + D + 0.002, y, y + 0.003, a, b);
  });
  box(M.quartz, KX, KX + D + 0.02, 0.87, 0.9, zB, zC);
  // sink + tap, induction hob
  box(M.shadow, KX + 0.1, KX + 0.52, 0.9, 0.901, 1.37, 1.87);
  mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 16), M.steel).position.set(KX + 0.06, 1.05, 1.62);
  const spout = mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 20, Math.PI), M.steel);
  spout.rotation.y = 0; spout.rotation.z = 0;
  spout.position.set(KX + 0.16, 1.2, 1.62);
  box(M.blackGlass, KX + 0.06, KX + 0.58, 0.9, 0.906, 2.04, 2.6);
  collide(KX, KX + D + 0.02, zA, zD);
  // green tile splashback
  {
    const g = new THREE.PlaneGeometry(zC - zB, 0.6);
    const m = mesh(g, M.tiles);
    m.rotation.y = Math.PI / 2;
    m.position.set(KX + 0.004, 1.2, (zB + zC) / 2);
    M.tiles.map.repeat.set((zC - zB) / 0.6, 1);
    box(M.glow, KX + 0.3, KX + 0.33, 1.495, 1.5, zB + 0.05, zC - 0.05);     // under-cabinet LED
  }
  // upper cabinets: light oak shaker doors, two rows
  {
    const x0 = KX, x1 = KX + 0.35, doors = 4, w = (zC - zB) / doors;
    for (const [y0, y1] of [[1.5, 2.15], [2.17, 2.45]]) {
      for (let i = 0; i < doors; i++) {
        const a = zB + i * w + 0.002, b = zB + (i + 1) * w - 0.002;
        box(M.oakLight, x0, x1, y0, y1, a, b);
        const f = 0.045, p = 0.008;
        box(M.oakLight, x1, x1 + p, y0, y0 + f, a, b);
        box(M.oakLight, x1, x1 + p, y1 - f, y1, a, b);
        box(M.oakLight, x1, x1 + p, y0, y1, a, a + f);
        box(M.oakLight, x1, x1 + p, y0, y1, b - f, b);
      }
    }
  }
  // dining table: white marble top on walnut legs, six green velvet chairs
  {
    const cx = -1.6, cz = 1.85, L = 1.8, Wd = 0.9, y = 0.75;
    box(M.marble, cx - Wd / 2, cx + Wd / 2, y - 0.03, y, cz - L / 2, cz + L / 2, 0.012);
    box(M.walnut, cx - Wd / 2 + 0.08, cx + Wd / 2 - 0.08, y - 0.1, y - 0.03, cz - L / 2 + 0.1, cz + L / 2 - 0.1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const l = mesh(new THREE.CylinderGeometry(0.025, 0.017, y - 0.03, 12), M.walnut);
      l.position.set(cx + sx * (Wd / 2 - 0.1), (y - 0.03) / 2, cz + sz * (L / 2 - 0.14));
      l.rotation.z = sx * 0.05; l.rotation.x = -sz * 0.05;
    }
    // vase with branches
    const v = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 24), M.glass);
    v.position.set(cx, y + 0.12, cz);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1;
      const tip = [cx + Math.cos(a) * 0.18, y + 0.55 + (i % 3) * 0.07, cz + Math.sin(a) * 0.15];
      rod(M.bark, [cx, y + 0.05, cz], tip, 0.003);
      for (let k = 0; k < 5; k++) {
        const lf = mesh(new THREE.SphereGeometry(0.018, 6, 4), M.leaf);
        lf.scale.set(1, 0.4, 1.8);
        lf.position.set(tip[0] + Math.sin(k * 2.1) * 0.05, tip[1] - k * 0.04, tip[2] + Math.cos(k * 2.1) * 0.05);
        lf.castShadow = false;
      }
    }
    collide(cx - Wd / 2, cx + Wd / 2, cz - L / 2, cz + L / 2);
    const chair = (x, z, rotY) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      group.add(g);
      box(M.velvetGreen, -0.24, 0.24, 0.42, 0.49, -0.22, 0.24, 0.035, g);
      const arc = new THREE.Shape();
      const a0 = -0.95, a1 = 0.95, ro = 0.3, ri = 0.25;
      arc.absarc(0, 0, ro, a0, a1, false);
      arc.absarc(0, 0, ri, a1, a0, true);
      const back = mesh(new THREE.ExtrudeGeometry(arc, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 20 }), M.velvetGreen, g);
      back.rotation.x = -Math.PI / 2;
      back.rotation.z = -Math.PI / 2;
      back.position.set(0, 0.58, 0.04);
      for (const [lx, lz] of [[-0.19, -0.17], [0.19, -0.17], [-0.19, 0.2], [0.19, 0.2]]) {
        const l = mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.43, 8), M.walnut, g);
        l.position.set(lx * 1.04, 0.21, lz * 1.04);
        l.rotation.z = -Math.sign(lx) * 0.06; l.rotation.x = Math.sign(lz) * 0.06;
      }
    };
    for (const zz of [1.15, 1.85, 2.55]) {
      chair(cx - Wd / 2 - 0.22, zz, Math.PI / 2 + Math.PI);   // west side, facing +X
      chair(cx + Wd / 2 + 0.22, zz, Math.PI / 2);             // east side, facing −X
    }
    collide(cx - Wd / 2 - 0.5, cx - Wd / 2, cz - 1.0, cz + 1.0);
    collide(cx + Wd / 2, cx + Wd / 2 + 0.5, cz - 1.0, cz + 1.0);
  }
  // pleated flush ceiling lights over the table
  for (const z of [1.35, 2.35]) {
    const g = new THREE.CylinderGeometry(0.21, 0.23, 0.11, small ? 64 : 120, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), zz = p.getZ(i), r = Math.hypot(x, zz);
      if (r < 0.05) continue;
      const a = Math.atan2(zz, x), k = 1 + 0.035 * Math.abs(Math.sin(a * 18));
      p.setX(i, x * k); p.setZ(i, zz * k);
    }
    g.computeVertexNormals();
    const m = mesh(g, new THREE.MeshStandardMaterial({ color: '#fbf6ee', emissive: '#ffe6c8', emissiveIntensity: 0.55, roughness: 0.8 }));
    m.position.set(-1.6, H - 0.056, z);
    m.castShadow = false;
  }
  lamp(-1.6, 2.6, 1.85, 2.2, 5);
  // kitchen curtains
  box(M.lacquer, -3.3, -0.4, H - 0.04, H, 0.38, 0.56);
  curtain(-3.2, -0.95, 0.43, M.sheer, 14, 0.02);
  curtain(-0.98, -0.45, 0.5, M.linen, 5, 0.05);

  // =====================================================================
  // ENTRANCE + HALL (after the GreenLine hall renders)
  // =====================================================================
  const blueFabric = new THREE.MeshStandardMaterial({ color: '#9eb0c4', roughness: 1, bumpMap: M.sofa.bumpMap, bumpScale: 0.25 });
  const darkStone = new THREE.MeshStandardMaterial({ map: M.stone.map, color: '#5b4638', roughness: 0.35 });
  const amber = new THREE.MeshStandardMaterial({ color: '#e8b877', emissive: '#ffb45e', emissiveIntensity: 0.9, roughness: 0.1, transparent: true, opacity: 0.85 });
  const crystal = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1da', emissiveIntensity: 0.55, roughness: 0.05 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: '#dfe3e4', metalness: 1, roughness: 0.03 });
  mirrorMat.userData.env = 1.6;

  // ---- interior doors: oak veneer leaf and frame, black inlay line, oak transom panel above
  {
    const rm = room.materials;
    rm.door.map = M.veneer.map; rm.door.color.set('#f2e6d2'); rm.door.needsUpdate = true;
    rm.doorFrame.map = M.veneer.map; rm.doorFrame.color.set('#e6d8c0'); rm.doorFrame.needsUpdate = true;
    rm.metal.color.set('#1b1b1b'); rm.metal.metalness = 0.5; rm.metal.roughness = 0.4;
    const head = room.H.doorHead;
    for (const d of P.DOORS) {
      if (d.kind !== 'interior') continue;
      const x0 = P.toX(d.r[0]), x1 = P.toX(d.r[1]), z0 = P.toZ(d.r[2]), z1 = P.toZ(d.r[3]);
      const alongX = x1 - x0 > z1 - z0;
      const u0 = alongX ? x0 : z0, u1 = alongX ? x1 : z1, w0 = alongX ? z0 : x0, w1 = alongX ? z1 : x1, c = (w0 + w1) / 2;
      const put = (mat, ua, ub, ya, yb, da, db) => {
        const a = Math.min(da, db), b = Math.max(da, db);
        const m = alongX ? box(mat, ua, ub, ya, yb, a, b) : box(mat, a, b, ya, yb, ua, ub);
        m.castShadow = false;
      };
      const frameLines = (ua, ub, ya, yb, face, s) => {
        const t = 0.006, e = 0.0025;
        put(M.blackMetal, ua, ub, ya, ya + t, face, face + s * e);
        put(M.blackMetal, ua, ub, yb - t, yb, face, face + s * e);
        put(M.blackMetal, ua, ua + t, ya, yb, face, face + s * e);
        put(M.blackMetal, ub - t, ub, ya, yb, face, face + s * e);
      };
      for (const s of [-1, 1]) {
        if (!d.open) frameLines(u0 + 0.12, u1 - 0.12, 0.11, head - 0.13, c + s * 0.02, s); // inlay on the leaf
        const wf = s < 0 ? w0 : w1;
        put(M.veneer, u0 - 0.07, u1 + 0.07, head + 0.07, 2.78, wf, wf + s * 0.018);     // transom panel
        frameLines(u0, u1, head + 0.14, 2.71, wf + s * 0.018, s);
      }
    }
  }

  // crystal bead basket chandelier on brass chains
  const chandelier = (x, z, yc = 2.42) => {
    const rows = small ? 8 : 13, per = small ? 22 : 40;
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0095, 6, 5), crystal, rows * per + 1);
    const o = new THREE.Object3D();
    let n = 0;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const rad = 0.2 * Math.cos(t * Math.PI * 0.46) + 0.02, y = yc + 0.12 - t * 0.3;
      for (let k = 0; k < per; k++) {
        const a = (k / per) * Math.PI * 2 + r * 0.1;
        o.position.set(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad);
        o.updateMatrix();
        beads.setMatrixAt(n++, o.matrix);
      }
    }
    o.position.set(x, yc - 0.22, z); o.scale.setScalar(2.4); o.updateMatrix(); beads.setMatrixAt(n++, o.matrix);
    beads.castShadow = false;
    group.add(beads);
    const ring = mesh(new THREE.TorusGeometry(0.22, 0.008, 8, 40), M.brass);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, yc + 0.12, z);
    for (let k = 0; k < 3; k++) { const a = k * 2.094; rod(M.brass, [x + Math.cos(a) * 0.22, yc + 0.12, z + Math.sin(a) * 0.22], [x, H - 0.05, z], 0.003); }
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), M.brass).position.set(x, H - 0.015, z);
    lamp(x, yc - 0.05, z, 1.4, 4.5, '#ffe2bd');
  };
  // slim glowing line frame recessed in the ceiling
  const ceilingFrame = (x0, x1, z0, z1) => {
    const t = 0.012, y0 = H - 0.003;
    box(M.glow, x0, x1, y0, H, z0, z0 + t); box(M.glow, x0, x1, y0, H, z1 - t, z1);
    box(M.glow, x0, x0 + t, y0, H, z0, z1); box(M.glow, x1 - t, x1, y0, H, z0, z1);
  };

  // ---- ENTRANCE: X −2.71 … 0, Z 6.06 … 7.50
  {
    const XL = -2.713, ZB = 7.5;
    box(blueFabric, XL, XL + 0.012, 0.085, H, 6.06, ZB);                     // textile wall, left
    box(blueFabric, -1.0, 0.1, 0.085, H, ZB - 0.012, ZB);                     // textile wall beside the front door
    box(M.blackMetal, XL + 0.012, XL + 0.016, 0.085, H, 6.9, 6.906);         // double black line like the render
    box(M.blackMetal, XL + 0.012, XL + 0.016, 0.085, H, 6.94, 6.946);
    // oval mirror with a halo
    {
      const w = 0.5, hgt = 1.55, yb = 0.38, cxm = -0.4;
      const st = (ww, hh) => { const r = ww / 2, sh = new THREE.Shape(); sh.absarc(0, hh - r, r, 0, Math.PI, false); sh.absarc(0, r, r, Math.PI, Math.PI * 2, false); sh.closePath(); return sh; };
      const glowM = mesh(new THREE.ShapeGeometry(st(w + 0.07, hgt + 0.07), 32), M.glow);
      glowM.rotation.y = Math.PI; glowM.position.set(cxm, yb - 0.035, ZB - 0.016); glowM.castShadow = false;
      const mir = mesh(new THREE.ExtrudeGeometry(st(w, hgt), { depth: 0.02, bevelEnabled: false, curveSegments: 32 }), mirrorMat);
      mir.rotation.y = Math.PI; mir.position.set(cxm, yb, ZB - 0.018); mir.castShadow = false;
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), M.spillRadial);
      halo.rotation.y = Math.PI; halo.position.set(cxm, yb + hgt / 2, ZB - 0.0135); halo.renderOrder = 3;
      group.add(halo);
    }
    // cream bench with chunky rounded ends and a grey throw
    {
      const x0 = XL + 0.03, x1 = XL + 0.45;
      box(M.cushionCream, x0, x1, 0.26, 0.44, 6.3, 7.3, 0.08);
      for (const z of [6.3, 7.06]) box(M.cushionCream, x0 + 0.02, x1 - 0.02, 0.0, 0.4, z, z + 0.24, 0.1);
      const throwM = new THREE.MeshStandardMaterial({ color: '#8e8f8c', roughness: 1 });
      box(throwM, x0 - 0.0, x1 + 0.012, 0.44, 0.452, 6.86, 7.0);
      box(throwM, x1, x1 + 0.012, 0.08, 0.45, 6.86, 7.0);
      box(M.veneer, x0 + 0.08, x0 + 0.3, 0.44, 0.452, 6.45, 6.62);            // a magazine
      collide(x0, x1, 6.3, 7.3);
      contact(x0, x1 + 0.05, 6.3, 7.3);
    }
    chandelier(-1.45, 6.78);
    ceilingFrame(-2.4, -0.3, 6.32, 7.24);
  }

  // ---- HALL: X 4.44 … 5.77, Z 4.08 … 6.47
  {
    const XR = 5.769, XLh = 4.435;
    box(blueFabric, XR - 0.012, XR, 0.085, H, 5.41, 6.47);                    // textile wall behind the console
    // console: veined stone top on two dark stone cylinders
    box(M.stone, XR - 0.33, XR - 0.012, 0.8, 0.845, 5.5, 6.4, 0.02);
    for (const z of [5.86, 6.04]) mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.8, 28), darkStone).position.set(XR - 0.17, 0.4, z);
    collide(XR - 0.33, XR, 5.5, 6.4);
    contact(XR - 0.3, XR, 5.75, 6.15);
    // vase with blossom branches
    {
      const vx = XR - 0.18, vz = 5.68, vy = 0.845;
      mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 24), M.ceramic).position.set(vx, vy + 0.1, vz);
      mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.06, 24), new THREE.MeshStandardMaterial({ color: '#a8683f', metalness: 0.7, roughness: 0.35 })).position.set(vx, vy + 0.03, vz);
      const blossom = new THREE.MeshStandardMaterial({ color: '#f3e3df', roughness: 0.8 });
      const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 6, 5), blossom, 70);
      const o = new THREE.Object3D();
      let n = 0;
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9, tip = [vx + Math.cos(a) * 0.16 - 0.03, vy + 0.5 + (i % 3) * 0.09, vz + Math.sin(a) * 0.2];
        rod(M.bark, [vx, vy + 0.18, vz], tip, 0.003);
        for (let k = 0; k < 10; k++) {
          const t = 0.45 + k * 0.06;
          o.position.set(vx + (tip[0] - vx) * t + Math.sin(k * 2.4 + i) * 0.03, vy + 0.18 + (tip[1] - vy - 0.18) * t + Math.cos(k * 1.7) * 0.02, vz + (tip[2] - vz) * t + Math.cos(k * 2.9 + i) * 0.03);
          o.updateMatrix(); flowers.setMatrixAt(n++, o.matrix);
        }
      }
      flowers.castShadow = false;
      group.add(flowers);
    }
    // brass wall light with three amber glass globes
    {
      const z = 6.18, x = XR - 0.05;
      rod(M.brass, [x, 1.3, z], [x, 2.05, z], 0.008);
      mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20), M.brass).rotateZ(Math.PI / 2).position.set(XR - 0.022, 1.7, z);
      for (const [dy, dz] of [[1.98, -0.08], [1.82, 0.09], [1.36, 0.0]]) {
        rod(M.brass, [x, dy, z], [x - 0.03, dy, z + dz], 0.005);
        mesh(new THREE.SphereGeometry(0.065, 20, 14), amber).position.set(x - 0.05, dy, z + dz);
      }
      lamp(x - 0.25, 1.75, z, 0.9, 3, '#ffc98a');
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), M.spillRadial);
      halo.rotation.y = -Math.PI / 2; halo.position.set(XR - 0.0135, 1.7, z); halo.renderOrder = 3;
      group.add(halo);
    }
    // mountain painting with a brass picture light, on the wall piece facing the hall
    {
      const cv = document.createElement('canvas'); cv.width = 384; cv.height = 576;
      const g = cv.getContext('2d');
      const sky = g.createLinearGradient(0, 0, 0, 576); sky.addColorStop(0, '#c9ced1'); sky.addColorStop(0.5, '#e4e2dc'); sky.addColorStop(1, '#b9c2b0');
      g.fillStyle = sky; g.fillRect(0, 0, 384, 576);
      const peak = (pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(([px, py]) => g.lineTo(px, py)); g.closePath(); g.fill(); };
      peak([[-20, 360], [120, 150], [200, 60], [270, 170], [404, 300], [404, 576], [-20, 576]], '#8d9499');
      peak([[200, 60], [235, 150], [205, 210], [170, 140]], '#f0f0ee');
      peak([[120, 150], [160, 215], [95, 245]], '#e7e8e6');
      peak([[150, 330], [250, 190], [330, 300], [404, 340], [404, 576], [60, 576]], '#4c5357');
      peak([[250, 190], [285, 260], [240, 300], [215, 250]], '#6a7176');
      peak([[-20, 430], [140, 370], [300, 410], [404, 380], [404, 576], [-20, 576]], '#7f9a62');
      peak([[-20, 500], [200, 440], [404, 470], [404, 576], [-20, 576]], '#5f8246');
      let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '30,40,35'},${rnd() * 0.07})`; g.fillRect(rnd() * 384, rnd() * 576, 2 + rnd() * 14, 1 + rnd() * 3); }
      for (let i = 0; i < 14; i++) { const px = 20 + rnd() * 110, py = 400 + rnd() * 60; peak([[px, py], [px + 5, py - 26 - rnd() * 14], [px + 10, py]], '#2f4a34'); }
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const w = 0.62, hgt = 0.93, zc = 4.6, yc = 1.52, x = XLh;
      box(M.blackMetal, x, x + 0.025, yc - hgt / 2 - 0.012, yc + hgt / 2 + 0.012, zc - w / 2 - 0.012, zc + w / 2 + 0.012);
      const pic = mesh(new THREE.PlaneGeometry(w, hgt), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 }));
      pic.rotation.y = Math.PI / 2; pic.position.set(x + 0.026, yc, zc); pic.castShadow = false;
      rod(M.brass, [x + 0.07, yc + hgt / 2 + 0.16, zc - 0.25], [x + 0.07, yc + hgt / 2 + 0.16, zc + 0.25], 0.008);
      rod(M.brass, [x, yc + hgt / 2 + 0.16, zc], [x + 0.07, yc + hgt / 2 + 0.16, zc], 0.006);
      lamp(x + 0.3, yc + 0.5, zc, 0.6, 2.2, '#ffe6c4');
    }
    chandelier(5.1, 5.25);
    ceilingFrame(4.68, 5.53, 4.32, 6.24);
  }

  // =====================================================================
  // BEDROOMS (main bedroom and children's room after GreenLine; guest bedroom in the same style)
  // =====================================================================
  const Sm = (o) => new THREE.MeshStandardMaterial(o);
  const BM = {
    upholstery: M.sofa.clone(), bedBrown: Sm({ color: '#8b7460', roughness: 1 }), sheet: Sm({ color: '#f3efe7', roughness: 1 }),
    runner: Sm({ color: '#e2d4bb', roughness: 1 }), rugCream: Sm({ color: '#e8e3d9', roughness: 1, bumpMap: M.rug.bumpMap, bumpScale: 0.25 }),
    rugGrey: Sm({ color: '#cdc8c1', roughness: 1, bumpMap: M.rug.bumpMap, bumpScale: 0.5 }),
    salmon: Sm({ color: '#dba084', roughness: 0.9 }), plaster: Sm({ map: M.stone.map, color: '#d9d5cf', roughness: 0.95 }),
    terracotta: Sm({ color: '#b3643f', roughness: 0.5 }), white: Sm({ color: '#f4f2ee', roughness: 0.5 }),
    bulb: new THREE.MeshBasicMaterial({ color: '#ffe9c9' }),
  };
  BM.upholstery.color.set('#dccdb6');
  const frame = (x, z, rotY) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; group.add(g); return g; };
  // bed in a local frame: headboard on the plane z = 0, mattress extends to +z, centred on x = 0
  const bed = (g, { w, L, fabric, duvet, headH = 1.05, headR = 0.07, runner = BM.runner }) => {
    box(fabric, -w / 2 - 0.05, w / 2 + 0.05, 0.05, headH, 0, 0.13, headR, g);
    box(fabric, -w / 2 - 0.03, w / 2 + 0.03, 0.05, 0.36, 0.1, L, 0.08, g);
    box(M.shadow, -w / 2 + 0.05, w / 2 - 0.05, 0, 0.06, 0.2, L - 0.1, 0, g);
    box(BM.sheet, -w / 2 + 0.04, w / 2 - 0.04, 0.34, 0.52, 0.15, L - 0.06, 0.06, g);
    box(duvet, -w / 2 + 0.02, w / 2 - 0.02, 0.45, 0.555, 0.78, L - 0.04, 0.05, g);
    box(runner, -w / 2 + 0.015, w / 2 - 0.015, 0.47, 0.565, 1.3, 1.62, 0.04, g);
    for (const sx of [-1, 1]) {
      const pl = mesh(new RoundedBoxGeometry(w / 2 - 0.12, 0.15, 0.46, 3, 0.07), BM.sheet, g);
      pl.position.set(sx * (w / 4 - 0.01), 0.62, 0.42); pl.rotation.x = -0.45;
    }
    const cu = mesh(new RoundedBoxGeometry(0.55, 0.13, 0.32, 3, 0.06), duvet, g);
    cu.position.set(0, 0.63, 0.66); cu.rotation.x = -0.5;
  };
  // curtain hanging along Z (for the windows on the east side)
  const curtainZ = (z0, z1, x, mat, folds, amp) => { const m = curtain(0, z1 - z0, 0, mat, folds, amp); m.rotation.y = Math.PI / 2; m.position.x = x; m.position.z = (z0 + z1) / 2; return m; };
  const glassPendant = (x, y, z) => {
    mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.17, 20, 1, true), M.glass).position.set(x, y, z);
    mesh(new THREE.SphereGeometry(0.022, 10, 8), BM.bulb).position.set(x, y - 0.01, z);
    mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10), M.brass).position.set(x, y + 0.1, z);
    rod(M.blackMetal, [x, y + 0.12, z], [x, H, z], 0.0015);
  };
  const wardrobe = (mat, x0, x1, z0, z1, alongZ, doors, handle) => { // full-height body, door joints, handles
    box(mat, x0, x1, 0.08, H, z0, z1);
    box(M.shadow, x0 + 0.02, x1 - 0.02, 0, 0.08, z0 + 0.02, z1 - 0.02);
    const a0 = alongZ ? z0 : x0, a1 = alongZ ? z1 : x1, w = (a1 - a0) / doors;
    const front = alongZ ? x1 : z0;              // alongZ: front faces +X; otherwise the front faces −Z
    const dir = alongZ ? 1 : -1;
    const line = (ua, ub, ya, yb, mat2, depth = 0.0015) => {
      const fa = Math.min(front, front + dir * depth), fb = Math.max(front, front + dir * depth);
      const m = alongZ ? box(mat2, fa, fb, ya, yb, ua, ub) : box(mat2, ua, ub, ya, yb, fa, fb);
      m.castShadow = false;
    };
    for (let i = 1; i < doors; i++) line(a0 + i * w - 0.0015, a0 + i * w + 0.0015, 0.08, H, M.shadow);
    line(a0, a1, 2.36, 2.363, M.shadow);
    for (let i = 0; i < doors; i += 2) {
      const u = a0 + (i + 1) * w;
      if (handle === 'bar') for (const du of [-0.05, 0.05]) line(u + du - 0.012, u + du + 0.012, 0.95, 1.85, M.blackMetal, 0.03);
      else for (const du of [-0.012, 0.012]) { // half-round pulls
        const hm = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24, 1, false, du < 0 ? Math.PI : 0, Math.PI), BM.white);
        if (alongZ) { hm.rotation.z = Math.PI / 2; hm.rotation.y = Math.PI / 2; hm.position.set(front + 0.012, 1.05, u + du); }
        else { hm.rotation.x = Math.PI / 2; hm.position.set(u + du, 1.05, front - 0.012); }
      }
    }
    collide(x0, x1, z0, z1);
  };
  const globe = (x, y, z) => { mesh(new THREE.SphereGeometry(0.055, 18, 12), BM.bulb).position.set(x, y, z); };

  // ---- MAIN BEDROOM (15.6 m²): X 5.69 … 10.19, Z 6.61 … 10.0
  {
    const ZS = 9.94; // face of the panelled headboard wall
    box(M.lacquer, 6.29, 10.19, 0, H, ZS, 10.1);
    for (const x of [7.05, 7.085, 8.0]) box(M.blackMetal, x - 0.004, x + 0.004, 0, H, ZS - 0.004, ZS);
    box(M.stoneLight, 9.4, 9.9, 0, H, ZS - 0.012, ZS);                        // lit stone strip
    for (const x of [9.392, 9.9]) box(M.glow, x, x + 0.008, 0.02, H - 0.02, ZS - 0.02, ZS - 0.012);
    glassPendant(9.55, 1.5, 9.68); glassPendant(9.72, 1.22, 9.6);
    mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 32), M.stone).position.set(9.6, 0.5, 9.52);
    mesh(new THREE.CylinderGeometry(0.07, 0.17, 0.48, 24), M.stone).position.set(9.6, 0.24, 9.52);
    bed(frame(8.3, ZS, Math.PI), { w: 1.8, L: 2.15, fabric: BM.upholstery, duvet: BM.bedBrown });
    collide(7.36, 9.24, 7.76, ZS);
    contact(7.3, 9.3, 7.7, ZS, RUG_Y + 0.003);
    box(M.oakLight, 6.7, 7.32, 0.38, 0.54, 9.55, ZS);                        // floating nightstand
    globe(7.068, 1.45, ZS - 0.07);
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), M.blackMetal).rotateX(Math.PI / 2).position.set(7.068, 1.45, ZS - 0.02);
    // wardrobe on the west wall + open oak shelves in the corner
    wardrobe(M.lacquer, 5.694, 6.29, 8.3, 9.5, true, 3, 'bar');
    box(M.oakLight, 5.694, 5.72, 0.08, H, 9.5, ZS);
    for (const y of [0.08, 0.9, 1.3, 1.7, 2.1, 2.36]) box(M.oakLight, 5.694, 6.27, y, y + 0.025, 9.5, ZS);
    box(M.lacquer, 5.694, 6.29, 2.385, H, 9.5, ZS);
    mesh(new THREE.SphereGeometry(0.09, 16, 12), M.darkCeramic).position.set(6.0, 2.21, 9.72);
    for (let i = 0; i < 4; i++) box(i % 2 ? M.veneer : BM.white, 5.8, 6.1, 0.925 + i * 0.03, 0.953 + i * 0.03, 9.56, 9.8);
    collide(5.694, 6.29, 9.5, ZS);
    // TV wall (north): TV, floating console with a dark stone top, standing oval mirror, chair
    const ZN = 6.607;
    box(M.blackMetal, 7.7, 8.9, 1.1, 1.78, ZN, ZN + 0.03);
    box(M.tv, 7.715, 8.885, 1.115, 1.765, ZN + 0.03, ZN + 0.032);
    box(M.lacquer, 7.3, 9.95, 0.6, 0.78, ZN, ZN + 0.4, 0.03);
    box(darkStone, 7.29, 9.96, 0.78, 0.8, ZN, ZN + 0.41);
    for (const x of [7.96, 8.62, 9.28]) box(M.shadow, x - 0.0015, x + 0.0015, 0.61, 0.77, ZN + 0.4, ZN + 0.402);
    collide(7.3, 9.95, ZN, ZN + 0.4);
    {
      const w = 0.52, hgt = 1.9, yb = 0.25, cxm = 9.1;
      const st = (ww, hh) => { const r = ww / 2, sh = new THREE.Shape(); sh.absarc(0, hh - r, r, 0, Math.PI, false); sh.absarc(0, r, r, Math.PI, Math.PI * 2, false); sh.closePath(); return sh; };
      const gl = mesh(new THREE.ShapeGeometry(st(w + 0.05, hgt + 0.05), 32), M.glow);
      gl.position.set(cxm, yb - 0.025, ZN + 0.004); gl.castShadow = false;
      const mir = mesh(new THREE.ShapeGeometry(st(w, hgt), 32), mirrorMat);
      mir.position.set(cxm, yb, ZN + 0.008); mir.castShadow = false;
    }
    {
      const v = mesh(new THREE.TorusGeometry(0.06, 0.03, 10, 20), BM.white); v.position.set(7.55, 0.89, ZN + 0.2); v.scale.y = 1.3;
      const g = frame(9.0, 7.42, Math.PI);                                 // chair faces the mirror
      box(M.cushionCream, -0.24, 0.24, 0.3, 0.46, -0.22, 0.22, 0.06, g);
      box(M.cushionCream, -0.26, 0.26, 0.3, 0.8, 0.2, 0.3, 0.05, g);
      for (const sx of [-1, 1]) box(M.cushionCream, sx * 0.24 - 0.04, sx * 0.24 + 0.04, 0, 0.62, -0.22, 0.28, 0.04, g);
      collide(8.7, 9.3, 7.1, 7.72);
    }
    box(M.glow, 5.9, 10.1, H - 0.02, H - 0.008, ZN + 0.02, ZN + 0.035);       // cove line
    box(BM.rugCream, 6.6, 9.95, 0, RUG_Y, 7.25, 9.85);
    curtainZ(6.7, 9.9, 9.76, M.sheer, 26, 0.022);
    curtainZ(6.66, 7.2, 9.68, M.linen, 6, 0.045);
    curtainZ(9.56, 9.92, 9.68, M.linen, 4, 0.045);
    for (const x of [6.9, 9.3]) for (const dx of [-0.04, 0.04]) box(M.blackMetal, x + dx - 0.006, x + dx + 0.006, H - 0.004, H, 7.2, 9.6);
    lamp(8.3, 2.5, 8.5, 1.5, 5.5, '#ffe2bf');
  }

  // ---- GUEST BEDROOM (14.3 m², not in the GreenLine set; same palette): X 5.86 … 10.19, Z 3.26 … 6.51
  {
    const ZS = 6.47, ZN = 3.259, XW = 5.862;
    box(M.veneer, 6.5, 10.19, 0, H, ZS, 6.51);
    for (const x of [7.15, 9.25]) box(M.blackMetal, x - 0.004, x + 0.004, 0, H, ZS - 0.004, ZS);
    bed(frame(8.2, ZS, Math.PI), { w: 1.6, L: 2.1, fabric: BM.upholstery, duvet: BM.runner, runner: BM.bedBrown });
    collide(7.36, 9.04, 4.36, ZS);
    contact(7.3, 9.1, 4.3, ZS, RUG_Y + 0.003);
    for (const x of [6.72, 9.12]) { box(M.oakLight, x, x + 0.52, 0.38, 0.54, 6.1, ZS); globe(x + 0.26, 1.4, ZS - 0.07); }
    wardrobe(M.lacquer, XW, XW + 0.6, 5.42, ZS + 0.03, true, 3, 'bar');
    box(M.oakLight, 7.3, 9.2, 0.72, 0.76, ZN, ZN + 0.5, 0.02);               // floating desk
    box(M.oakLight, 7.3, 9.2, 0.6, 0.72, ZN, ZN + 0.46);
    const rm = mesh(new THREE.CircleGeometry(0.33, 40), mirrorMat); rm.position.set(8.25, 1.5, ZN + 0.012); rm.castShadow = false;
    const rg = mesh(new THREE.CircleGeometry(0.35, 40), M.brass); rg.position.set(8.25, 1.5, ZN + 0.008);
    box(M.cushionCream, 8.0, 8.5, 0.0, 0.44, ZN + 0.55, ZN + 1.0, 0.1);      // pouf
    collide(7.3, 9.2, ZN, ZN + 0.5);
    box(BM.rugCream, 6.9, 9.7, 0, RUG_Y, 3.9, 6.3);
    curtainZ(3.35, 6.42, 9.76, M.sheer, 24, 0.022);
    curtainZ(3.32, 3.72, 9.68, M.linen, 4, 0.045);
    curtainZ(5.86, 6.42, 9.68, M.linen, 5, 0.045);
    lamp(8.0, 2.5, 4.9, 1.4, 5.5, '#ffe2bf');
  }

  // ---- CHILDREN'S ROOM (14.7 m²): X 4.53 … 8.81, Z 0 … 3.17
  {
    const XW = 4.528, XE = 8.806, ZS = 3.167;
    box(BM.salmon, XW, XW + 0.012, 0.085, H, 0, ZS);                          // salmon wall behind the bed
    const panel = (zc, w, hgt, r) => {
      const sh = new THREE.Shape();
      sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, hgt - r); sh.quadraticCurveTo(w / 2, hgt, w / 2 - r, hgt);
      sh.lineTo(-w / 2 + r, hgt); sh.quadraticCurveTo(-w / 2, hgt, -w / 2, hgt - r); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false, curveSegments: 16 });
      g.rotateY(Math.PI / 2);
      const m = mesh(g, BM.plaster); m.position.set(XW + 0.012, 0, zc);
    };
    panel(1.6, 2.0, 2.15, 0.45);
    panel(0.22, 0.75, 2.15, 0.35);
    bed(frame(XW + 0.037, 1.5, Math.PI / 2), { w: 1.2, L: 2.1, fabric: M.cushionCream, duvet: BM.sheet, headH: 1.0, headR: 0.3, runner: BM.salmon });
    collide(XW, 6.72, 0.87, 2.13);
    contact(XW, 6.75, 0.85, 2.15, RUG_Y + 0.003);
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 32), BM.white).position.set(4.78, 0.25, 0.64);
    for (const y of [0.17, 0.33]) mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.006, 32), M.shadow).position.set(4.78, y, 0.64);
    {
      const dome = mesh(new THREE.SphereGeometry(0.2, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), BM.terracotta);
      dome.scale.y = 0.45; dome.position.set(4.82, 1.2, 0.64);
      mesh(new THREE.SphereGeometry(0.04, 12, 10), M.blackMetal).position.set(4.82, 1.21, 0.64);
      rod(M.blackMetal, [4.82, 1.29, 0.64], [4.82, H, 0.64], 0.0018);
      lamp(4.82, 1.1, 0.64, 0.7, 2.5, '#ffd3a3');
    }
    wardrobe(M.veneer, 5.85, 7.45, ZS - 0.5, ZS, false, 4, 'round');
    // study corner on the east wall: salmon shelf niche with lit shelves, curved oak desk, white chair
    {
      box(BM.salmon, XE - 0.36, XE, 0.76, H, 2.45, 3.1);
      box(BM.salmon, XE - 0.34, XE, 0.0, 0.76, 1.8, 1.84);
      for (const y of [1.15, 1.55, 1.95, 2.35]) {
        box(BM.salmon, XE - 0.38, XE - 0.36, y, y + 0.022, 2.45, 3.1);
        box(BM.salmon, XE - 0.6, XE - 0.36, y, y + 0.022, 2.47, 3.08);
        box(M.glow, XE - 0.4, XE - 0.38, y - 0.006, y, 2.5, 3.05);
        const cols = ['#2b2b2b', '#f1efe9', '#c9b08d', '#8b3a2f', '#e9e3d8', '#3a3f45'];
        let z = 2.5;
        for (let k = 0; k < 9 && z < 3.0; k++) { const t = 0.02 + ((k * 7 + Math.round(y * 10)) % 4) * 0.008, hh = 0.16 + ((k * 5) % 3) * 0.03; box(Sm({ color: cols[(k + Math.round(y * 10)) % cols.length], roughness: 0.8 }), XE - 0.56, XE - 0.4, y + 0.022, y + 0.022 + hh, z, z + t); z += t + 0.003 + (k % 3 === 2 ? 0.08 : 0); }
      }
      prism(M.oakLight, XE - 0.66, XE, 0.72, 0.76, 1.78, 3.1, 0.25);
      box(M.oakLight, XE - 0.6, XE, 0.58, 0.72, 2.3, 3.1);
      box(BM.salmon, XE - 0.6, XE - 0.56, 0, 0.58, 3.06, 3.1);
      collide(XE - 0.66, XE, 1.78, 3.1);
      const g = frame(7.82, 2.4, -Math.PI / 2);                               // chair faces the desk (+X)
      box(BM.white, -0.22, 0.22, 0.42, 0.5, -0.22, 0.2, 0.05, g);
      box(BM.white, -0.2, 0.2, 0.5, 0.92, 0.17, 0.23, 0.04, g);
      mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 10), BM.white, g).position.set(0, 0.24, 0);
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; const l = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), BM.white, g); l.rotation.z = Math.PI / 2; l.rotation.y = a; l.position.set(Math.cos(a) * 0.14, 0.05, -Math.sin(a) * 0.14); }
      collide(7.55, 8.1, 2.1, 2.7);
    }
    // abstract painting on the window wall, left of the window
    {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 360;
      const g = cv.getContext('2d');
      g.fillStyle = '#e9e2d4'; g.fillRect(0, 0, 256, 360);
      g.fillStyle = '#5a3324'; g.beginPath(); g.moveTo(256, 150); g.bezierCurveTo(170, 170, 150, 250, 60, 360); g.lineTo(256, 360); g.closePath(); g.fill();
      g.strokeStyle = '#a5633f'; g.lineWidth = 16; g.beginPath(); g.moveTo(180, 0); g.bezierCurveTo(140, 110, 90, 180, 10, 300); g.stroke();
      let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.08})`; g.fillRect(rnd() * 256, rnd() * 360, 1, 6 + rnd() * 20); }
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const pm = mesh(new THREE.PlaneGeometry(0.6, 0.85), Sm({ map: tx, roughness: 0.9 })); pm.position.set(4.98, 1.52, 0.022); pm.castShadow = false;
      box(M.oakLight, 4.67, 5.29, 1.085, 1.955, 0, 0.02);
    }
    box(BM.rugGrey, 5.0, 8.05, 0, RUG_Y, 0.62, 2.45);
    box(M.lacquer, 4.6, 8.75, H - 0.04, H, 0.38, 0.56);
    curtain(4.62, 8.72, 0.44, M.sheer, 34, 0.022);
    curtain(4.58, 5.05, 0.52, M.linen, 5, 0.04);
    for (const [x, z] of [[5.6, 1.2], [7.6, 1.2], [5.6, 2.3], [7.6, 2.3]]) {
      mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 16), BM.white).position.set(x, H - 0.045, z);
      const d = mesh(new THREE.CircleGeometry(0.035, 16), BM.bulb); d.rotation.x = Math.PI / 2; d.position.set(x, H - 0.091, z);
    }
    lamp(6.6, 2.6, 1.7, 1.6, 5.5, '#fff0dc');
  }

  buildWetRooms({ box, mesh, rod, lamp, collide, group, M, H, mirrorMat, frame, small });

  const pool = Array.from({ length: small ? 4 : 8 }, () => { const l = new THREE.PointLight('#ffffff', 0, 6, 2); group.add(l); return l; });
  const updateLights = (cam) => {
    for (const s of lampSpecs) s.d = Math.hypot(s.pos.x - cam.x, s.pos.z - cam.z);
    lampSpecs.sort((a, b) => a.d - b.d);
    const edge = lampSpecs.length > pool.length ? lampSpecs[pool.length].d : Infinity; // first lamp left out
    pool.forEach((l, i) => {
      const s = lampSpecs[i];
      if (!s) { l.intensity = 0; return; }
      l.position.copy(s.pos); l.color.copy(s.color); l.distance = s.dist;
      l.intensity = s.intensity * Math.min(1, Math.max(0, (edge - s.d) / 1.2));     // fades in and out, no popping
    });
  };
  updateLights(new THREE.Vector3(2.2, 1.5, 3.6));
  return { group, colliders, updateLights };
}
