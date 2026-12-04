// The empty room: walls, floor, ceiling, windows, doors, skirting, electrical points, outside.
// Pure geometry + materials; no furniture. Furniture lives in js/interior/.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import * as P from './plan-data.js';
import { createMaterials } from './materials.js';

const { toX, toZ, H } = P;
const PLAN_CUT = 1.2; // height of the horizontal cut used by plan view and the plan checks

// Box from world extents, with UVs in world metres so textures keep real scale.
function boxGeo(x0, x1, y0, y1, z0, z1, tile = [1, 1]) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v;
    if (ax > 0.5) { u = z; v = y; } else if (ay > 0.5) { u = x; v = z; } else { u = x; v = y; }
    uv.setXY(i, u / tile[0], v / tile[1]);
  }
  return g;
}

class Batch {
  constructor() { this.parts = new Map(); }
  add(key, geo) {
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(geo);
  }
  build(materials, group) {
    for (const [key, geos] of this.parts) {
      const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
      const mesh = new THREE.Mesh(merged, materials[key]);
      mesh.name = key;
      mesh.castShadow = key !== 'glass';
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
}

const rectM = (r) => ({ x0: toX(r[0]), x1: toX(r[1]), z0: toZ(r[2]), z1: toZ(r[3]) });

export function buildRoom(renderer, { quality = 'high' } = {}) {
  const mats = createMaterials(renderer);
  const tile = (m) => (m.map && m.map.userData.tile) || [1, 1];
  const B = new Batch();
  const group = new THREE.Group();
  group.name = 'room';
  const boxes = [];      // everything with a footprint, for colliders and the plan cut
  const add = (key, x0, x1, y0, y1, z0, z1, role) => {
    B.add(key, boxGeo(x0, x1, y0, y1, z0, z1, tile(mats[key])));
    if (role) boxes.push({ role, x0, x1, y0, y1, z0, z1 });
  };

  // ---- floor and ceiling
  for (const r of P.FLOOR) {
    const { x0, x1, z0, z1 } = rectM(r);
    const f = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    f.rotateX(-Math.PI / 2);
    f.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const c = f.clone();
    c.rotateX(Math.PI); // face down
    c.translate(0, H.ceiling, (z0 + z1)); // rotateX(pi) mirrored z about 0; move back
    for (const [g, m] of [[f, mats.floor], [c, mats.ceiling]]) {
      const p = g.attributes.position, uv = g.attributes.uv, t = tile(m);
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / t[0], p.getZ(i) / t[1]);
    }
    B.add('floor', f);
    B.add('ceiling', c);
  }

  // ---- solid walls
  const SK = 0.012; // skirting thickness proud of the wall
  const skirt = (x0, x1, z0, z1) => add('skirting', x0 - SK, x1 + SK, 0, H.skirting, z0 - SK, z1 + SK);
  for (const w of P.WALLS) {
    const { x0, x1, z0, z1 } = rectM(w.r);
    add('wall', x0, x1, 0, H.ceiling, z0, z1, 'wall');
    if (!w.id.startsWith('facade')) skirt(x0, x1, z0, z1);
  }
  // facade inner face gets skirting only on the room side
  for (const w of P.WALLS.filter((w) => w.id.startsWith('facade'))) {
    const { x0, x1 } = rectM(w.r);
    add('skirting', x0, x1, 0, H.skirting, 0, SK);
  }

  // ---- exterior cladding layer on the facade (double line on the plan, y 96..116 px)
  const cladZ0 = toZ(96), cladZ1 = toZ(116);
  const facadeSpans = [[49, 158], [386, 631], [859, 1081], [1309, 1616]];
  for (const [a, b] of facadeSpans) add('facade', toX(a), toX(b), -0.4, H.ceiling + 0.4, cladZ0, cladZ1);
  // vertical fins on the outside (small squares on the plan)
  for (const fx of [150, 520, 595, 965, 1037, 1460]) {
    add('facade', toX(fx - 5), toX(fx + 5), -6, H.ceiling + 6, toZ(78), cladZ0);
  }
  // slab edges between storeys, seen through the window
  for (const y of [-0.4, H.ceiling]) add('facade', toX(49), toX(1616), y, y + 0.4, cladZ0, cladZ1);

  // ---- windows
  // Built in a local frame: u = along the wall, y = up, d = depth from the outer face of the
  // structural wall towards the room. 'north' = facade at the top of the plan, 'east' = right side.
  const FR = 0.065; // PVC frame profile face width
  for (const w of P.WINDOWS) {
    const east = w.side === 'east';
    const r = rectM(w.r);
    const u0w = east ? r.z0 : r.x0, u1w = east ? r.z1 : r.x1;
    const T = east ? r.x1 - r.x0 : r.z1 - r.z0;           // structural wall thickness
    const L = (key, u0, u1, y0, y1, d0, d1, role) => east
      ? add(key, r.x1 - d1, r.x1 - d0, y0, y1, u0, u1, role)
      : add(key, u0, u1, y0, y1, r.z0 + d0, r.z0 + d1, role);
    const x0 = u0w, x1 = u1w;
    // sill wall and head wall inside the structural opening + cladding parts
    L('wall', x0, x1, 0, H.windowSill, 0, T, 'sill');
    L('wall', x0, x1, H.windowHead, H.ceiling, 0, T, 'lintel');
    if (!east) {
      add('facade', x0, x1, -0.4, H.windowSill, cladZ0, cladZ1);
      add('facade', x0, x1, H.windowHead, H.ceiling + 0.4, cladZ0, cladZ1);
    }
    L('skirting', x0, x1, 0, H.skirting, T, T + SK);
    // frame plane sits in the outer third of the wall -> deep inner reveal
    const fz0 = 0.02, fz1 = fz0 + 0.07;
    const y0 = H.windowSill, y1 = H.windowHead;
    L('pvc', x0, x1, y0, y0 + FR, fz0, fz1);
    L('pvc', x0, x1, y1 - FR, y1, fz0, fz1);
    L('pvc', x0, x0 + FR, y0, y1, fz0, fz1);
    L('pvc', x1 - FR, x1, y0, y1, fz0, fz1);
    // mullion: fixed pane + opening sash
    const mx = x0 + (x1 - x0) * 0.62;
    L('pvc', mx - 0.04, mx + 0.04, y0, y1, fz0, fz1);
    const sx0 = mx + 0.04, sx1 = x1 - FR;
    const sz0 = fz1 - 0.03, sz1 = fz1 + 0.012;
    L('pvc', sx0, sx1, y0 + FR, y0 + FR + 0.055, sz0, sz1);
    L('pvc', sx0, sx1, y1 - FR - 0.055, y1 - FR, sz0, sz1);
    L('pvc', sx0, sx0 + 0.055, y0 + FR, y1 - FR, sz0, sz1);
    L('pvc', sx1 - 0.055, sx1, y0 + FR, y1 - FR, sz0, sz1);
    // handle on the sash (hinges on the far side)
    L('pvc', sx0 + 0.015, sx0 + 0.04, 1.45, 1.53, sz1, sz1 + 0.02);
    L('pvc', sx0 + 0.02, sx0 + 0.035, 1.33, 1.5, sz1 + 0.02, sz1 + 0.04);
    // gaskets + glass
    const gz = (fz0 + fz1) / 2;
    L('gasket', x0 + FR, mx - 0.04, y0 + FR, y0 + FR + 0.006, gz - 0.012, gz + 0.012);
    L('gasket', sx0 + 0.055, sx1 - 0.055, y0 + FR + 0.055, y0 + FR + 0.061, gz - 0.012, gz + 0.012);
    L('glass', x0 + FR, mx - 0.04, y0 + FR, y1 - FR, gz - 0.003, gz + 0.003);
    L('glass', sx0 + 0.055, sx1 - 0.055, y0 + FR + 0.055, y1 - FR - 0.055, gz - 0.003, gz + 0.003);
    // window board inside
    L('sill', x0 - 0.04, x1 + 0.04, y0 - 0.03, y0, fz1, T + 0.05);
    // panel radiator under the window (type 22, 500 mm high)
    const rw = Math.min(1.6, x1 - x0 - 0.3), rc = (x0 + x1) / 2;
    const rz0 = T + 0.05, rz1 = rz0 + 0.1;
    L('radiator', rc - rw / 2, rc + rw / 2, 0.12, 0.62, rz0, rz1, 'radiator');
    const ribs = Math.round(rw / 0.066);
    for (let k = 0; k <= ribs; k++) {
      const x = rc - rw / 2 + 0.03 + k * ((rw - 0.06) / ribs);
      L('radiator', x - 0.006, x + 0.006, 0.14, 0.6, rz1, rz1 + 0.004);
    }
    L('gasket', rc - rw / 2 + 0.01, rc + rw / 2 - 0.01, 0.62, 0.622, rz0 + 0.01, rz1 - 0.01);
    L('metal', rc + rw / 2 - 0.02, rc + rw / 2 + 0.03, 0.1, 0.14, rz0 + 0.02, rz0 + 0.06);
  }

  // ---- doors (closed unless plan-data gives open: { hinge, dir }; an open leaf stands at 90°)
  for (const d of P.DOORS) {
    const { x0, x1, z0, z1 } = rectM(d.r);
    const alongX = x1 - x0 > z1 - z0;
    const head = d.kind === 'entrance' ? H.frontDoorHead : H.doorHead;
    add('wall', x0, x1, head, H.ceiling, z0, z1, 'lintel');
    const leafKey = d.kind === 'entrance' ? 'entranceDoor' : 'door';
    const frameKey = d.kind === 'entrance' ? 'entranceDoor' : 'doorFrame';
    const CAS = 0.07, PROUD = 0.018, LEAF = d.kind === 'entrance' ? 0.07 : 0.04;
    if (alongX) {
      const zc = (z0 + z1) / 2;
      // jambs and head inside the opening
      add(frameKey, x0, x0 + 0.03, 0, head, z0, z1);
      add(frameKey, x1 - 0.03, x1, 0, head, z0, z1);
      add(frameKey, x0, x1, head - 0.03, head, z0, z1);
      // casings on both faces
      for (const [za, zb] of [[z0 - PROUD, z0], [z1, z1 + PROUD]]) {
        add(frameKey, x0 - CAS, x0, 0, head + CAS, za, zb);
        add(frameKey, x1, x1 + CAS, 0, head + CAS, za, zb);
        add(frameKey, x0, x1, head, head + CAS, za, zb);
      }
      if (d.open) {
        const w = x1 - x0 - 0.06, hx = d.open.hinge === 'x0' ? x0 + 0.03 : x1 - 0.03 - LEAF;
        add(leafKey, hx, hx + LEAF, 0.01, head - 0.03, d.open.dir > 0 ? z1 : z0 - w, d.open.dir > 0 ? z1 + w : z0, 'door');
      } else add(leafKey, x0 + 0.03, x1 - 0.03, 0.01, head - 0.03, zc - LEAF / 2, zc + LEAF / 2, 'door');
      if (!d.open) for (const s of [-1, 1]) { // lever handles both sides, lock side = x1
        const zf = zc + s * (LEAF / 2);
        add('metal', x1 - 0.1, x1 - 0.085, 0.98, 1.06, Math.min(zf, zf + s * 0.05), Math.max(zf, zf + s * 0.05));
        add('metal', x1 - 0.24, x1 - 0.085, 1.0, 1.04, Math.min(zf + s * 0.04, zf + s * 0.06), Math.max(zf + s * 0.04, zf + s * 0.06));
      }
    } else {
      const xc = (x0 + x1) / 2;
      add(frameKey, x0, x1, 0, head, z0, z0 + 0.03);
      add(frameKey, x0, x1, 0, head, z1 - 0.03, z1);
      add(frameKey, x0, x1, head - 0.03, head, z0, z1);
      for (const [xa, xb] of [[x0 - PROUD, x0], [x1, x1 + PROUD]]) {
        add(frameKey, xa, xb, 0, head + CAS, z0 - CAS, z0);
        add(frameKey, xa, xb, 0, head + CAS, z1, z1 + CAS);
        add(frameKey, xa, xb, head, head + CAS, z0, z1);
      }
      if (d.open) {
        const w = z1 - z0 - 0.06, hz = d.open.hinge === 'z0' ? z0 + 0.03 : z1 - 0.03 - LEAF;
        add(leafKey, d.open.dir > 0 ? x1 : x0 - w, d.open.dir > 0 ? x1 + w : x0, 0.01, head - 0.03, hz, hz + LEAF, 'door');
      } else add(leafKey, xc - LEAF / 2, xc + LEAF / 2, 0.01, head - 0.03, z0 + 0.03, z1 - 0.03, 'door');
      if (!d.open) for (const s of [-1, 1]) {
        const xf = xc + s * (LEAF / 2);
        add('metal', Math.min(xf, xf + s * 0.05), Math.max(xf, xf + s * 0.05), 0.98, 1.06, z1 - 0.1, z1 - 0.085);
        add('metal', Math.min(xf + s * 0.04, xf + s * 0.06), Math.max(xf + s * 0.04, xf + s * 0.06), 1.0, 1.04, z1 - 0.24, z1 - 0.085);
      }
    }
  }

  // ---- electrical points
  for (const f of P.FIXTURES) {
    const [nx, nz] = f.n;
    const wx = toX(f.x), wz = toZ(f.y);
    const t = [-nz, nx]; // tangent along the wall
    const dx = f.dx || 0;
    const cx = wx + t[0] * dx, cz = wz + t[1] * dx;
    const plate = (w, h, d, key, off = 0, yOff = 0) => {
      const hw = w / 2, hd = d / 2;
      const px = cx + nx * (off + hd), pz = cz + nz * (off + hd);
      const ex = nx !== 0 ? hd : hw, ez = nz !== 0 ? hd : hw;
      add(key, px - ex, px + ex, f.h + yOff - h / 2, f.h + yOff + h / 2, pz - ez, pz + ez);
    };
    const sx = (along) => [cx + t[0] * along, cz + t[1] * along];
    const socketAt = (along) => {
      const [ax, az] = sx(along);
      const px = ax + nx * 0.012, pz = az + nz * 0.012;
      const e = 0.022;
      add('socketHole', px - (nx ? 0.003 : e), px + (nx ? 0.003 : e), f.h - e, f.h + e, pz - (nz ? 0.003 : e), pz + (nz ? 0.003 : e));
    };
    if (f.type === 'socket1' || f.type === 'switch1' || f.type === 'tv') {
      plate(0.082, 0.082, 0.012, 'plastic');
      if (f.type === 'socket1') socketAt(0);
      if (f.type === 'tv') plate(0.02, 0.02, 0.006, 'socketHole', 0.012);
      if (f.type === 'switch1') plate(0.05, 0.05, 0.006, 'plastic', 0.012);
    } else if (f.type === 'socket2' || f.type === 'switch2') {
      // two-gang frame
      const [ax, az] = [cx, cz];
      const w = 0.154, hd = 0.006;
      const px = ax + nx * hd, pz = az + nz * hd;
      add('plastic', px - (nx ? hd : w / 2), px + (nx ? hd : w / 2), f.h - 0.041, f.h + 0.041, pz - (nz ? hd : w / 2), pz + (nz ? hd : w / 2));
      if (f.type === 'socket2') { socketAt(-0.036); socketAt(0.036); }
      else for (const a of [-0.025, 0.025]) {
        const [bx, bz] = sx(a);
        const qx = bx + nx * 0.015, qz = bz + nz * 0.015;
        add('plastic', qx - (nx ? 0.003 : 0.022), qx + (nx ? 0.003 : 0.022), f.h - 0.025, f.h + 0.025, qz - (nz ? 0.003 : 0.022), qz + (nz ? 0.003 : 0.022));
      }
    } else if (f.type === 'intercom') {
      plate(0.1, 0.2, 0.03, 'plastic');
      plate(0.06, 0.05, 0.004, 'gasket', 0.03, 0.04);
    } else if (f.type === 'panel') {
      plate(0.3, 0.4, 0.02, 'plastic');
      plate(0.26, 0.004, 0.003, 'socketHole', 0.02, 0.0);
    }
  }

  // ---- ceiling cable outlets (bare finish: cable with a terminal block)
  for (const [px, py] of P.CEILING_CABLES) {
    const x = toX(px), z = toZ(py);
    add('cable', x - 0.004, x + 0.004, H.ceiling - 0.14, H.ceiling, z - 0.004, z + 0.004);
    add('plastic', x - 0.012, x + 0.012, H.ceiling - 0.16, H.ceiling - 0.14, z - 0.006, z + 0.006);
  }

  // ---- outside: AC units in their baskets, ground far below
  for (const [a, b] of [[860, 955], [1310, 1405]]) {
    const x0 = toX(a), x1 = toX(b), z0 = toZ(15), z1 = toZ(60);
    add('acUnit', x0 + 0.03, x1 - 0.03, 0.15, 0.7, z0 + 0.03, z1 - 0.03);
    add('gasket', x0, x1, 0.1, 0.13, z0, z1);
    for (const xx of [x0, x1 - 0.02]) add('gasket', xx, xx + 0.02, 0.1, 0.8, z0, z0 + 0.02);
  }

  B.build(mats, group);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), mats.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -27; // flat is assumed to be on ~9th floor; only matters for the view out
  group.add(ground);

  // sky dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color('#a9c6e4') }, mid: { value: new THREE.Color('#e9f0f6') }, bot: { value: new THREE.Color('#d8d4cc') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.0 ? mix(mid, top, pow(h,0.6)) : mix(mid, bot, pow(-h,0.4)); gl_FragColor=vec4(c,1.0);}',
    }),
  );
  sky.name = 'sky';
  group.add(sky);

  // ---- plan-view caps: flat fills where walls/doors are cut at PLAN_CUT
  const caps = new THREE.Group();
  caps.name = 'planCaps';
  const capMat = { wall: mats.poche, door: new THREE.MeshBasicMaterial({ color: '#8a8580' }) };
  const capGeos = { wall: [], door: [] };
  for (const b of boxes) {
    if (!(b.y0 <= PLAN_CUT && b.y1 >= PLAN_CUT)) continue;
    const key = b.role === 'door' ? 'door' : b.role === 'wall' ? 'wall' : null;
    if (!key) continue;
    const g = new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0);
    g.rotateX(-Math.PI / 2);
    g.translate((b.x0 + b.x1) / 2, PLAN_CUT - 0.005, (b.z0 + b.z1) / 2);
    capGeos[key].push(g);
  }
  for (const k of ['wall', 'door']) {
    const mesh = new THREE.Mesh(mergeGeometries(capGeos[k]), capMat[k]);
    mesh.name = 'cap-' + k;
    mesh.renderOrder = 2;
    caps.add(mesh);
  }
  caps.traverse((o) => o.layers.set(1));
  group.add(caps);

  // ---- daylight
  const lights = new THREE.Group();
  lights.name = 'roomLights';
  lights.add(new THREE.HemisphereLight('#eef3f8', '#ddd4c8', 1.7));
  const sun = new THREE.DirectionalLight('#fff4e5', 1.6);
  sun.position.set(-6, 14, -16);
  sun.target.position.set(2, 0, 4);
  sun.castShadow = quality === 'high';
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  lights.add(sun, sun.target);
  RectAreaLightUniformsLib.init();
  for (const w of P.WINDOWS) {
    const { x0, x1, z0, z1 } = rectM(w.r);
    const east = w.side === 'east', yc = (H.windowSill + H.windowHead) / 2;
    const ra = new THREE.RectAreaLight('#f3f6fa', 3.2, east ? z1 - z0 : x1 - x0, H.windowHead - H.windowSill);
    if (east) { ra.position.set(x0 + 0.02, yc, (z0 + z1) / 2); ra.lookAt(x0 - 5, yc, (z0 + z1) / 2); }
    else { ra.position.set((x0 + x1) / 2, yc, -0.02); ra.lookAt((x0 + x1) / 2, yc, 5); }
    lights.add(ra);
  }
  group.add(lights);

  // colliders (XZ rectangles) for the walk camera
  const colliders = boxes
    .filter((b) => ['wall', 'sill', 'door', 'radiator'].includes(b.role) && b.y0 < 1.8)
    .map(({ x0, x1, z0, z1, role }) => ({ x0, x1, z0, z1, role }));

  const zones = Object.fromEntries(Object.entries(P.ZONES).map(([k, r]) => [k, rectM(r)]));

  return { group, caps, colliders, zones, materials: mats, boxes, PLAN_CUT, H };
}
