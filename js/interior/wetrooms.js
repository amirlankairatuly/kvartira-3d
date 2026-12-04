// Bathrooms, WC + laundry and the two walk-in wardrobes, after the GreenLine renders.
// Called from interior.js with its helpers (box, mesh, rod, lamp, collide, …).
import * as THREE from 'three';

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function cnv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function squareTiles(face, grout, n = 4) { // n × n tiles per texture
  const [c, g] = cnv(256); const R = rng(4);
  g.fillStyle = grout; g.fillRect(0, 0, 256, 256);
  const s = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = face; g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); g.fillStyle = `rgba(255,255,255,${R() * 0.12})`; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); }
  return tex(c);
}
function glassBlockBump() {
  const [c, g] = cnv(256); const R = rng(8);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    for (let k = 0; k < 26; k++) {
      const x = i * 128 + 14 + R() * 100, y = j * 128 + 14 + R() * 100, r = 8 + R() * 22;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const up = R() < 0.5; gr.addColorStop(0, up ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    g.strokeStyle = '#101010'; g.lineWidth = 6; g.strokeRect(i * 128 + 3, j * 128 + 3, 122, 122);
  }
  return tex(c, false);
}
function terrazzo() {
  const [c, g] = cnv(512); const R = rng(12);
  g.fillStyle = '#e4e1dc'; g.fillRect(0, 0, 512, 512);
  const cols = ['#b9b4ad', '#8f8a84', '#d9b7a8', '#f4f2ee', '#6f6a66', '#c9a394'];
  for (let i = 0; i < 1500; i++) { g.fillStyle = cols[Math.floor(R() * cols.length)]; g.beginPath(); g.ellipse(R() * 512, R() * 512, 1 + R() * 5, 1 + R() * 3.5, R() * 3, 0, 7); g.fill(); }
  return tex(c);
}
function redMarble() {
  const [c, g] = cnv(1024); const R = rng(20);
  g.fillStyle = '#3d1418'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${90 + R() * 40},${20 + R() * 20},${24 + R() * 20},${0.05 + R() * 0.1})`; g.beginPath(); g.ellipse(R() * 1024, R() * 1024, 30 + R() * 120, 10 + R() * 40, R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) {
    let x = R() * 1024, y = R() * 1024, a = R() * 6.28;
    g.strokeStyle = `rgba(245,235,230,${0.35 + R() * 0.5})`; g.lineWidth = 0.6 + R() * 2.4; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 16; k++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * (20 + R() * 40); y += Math.sin(a) * (20 + R() * 40); g.lineTo(x, y); if (R() < 0.25) { g.stroke(); g.beginPath(); g.moveTo(x, y); a += (R() - 0.5) * 2; } }
    g.stroke();
  }
  return tex(c);
}
function mosaic() { // black and white stone pieces, slightly irregular
  const [c, g] = cnv(512); const R = rng(30);
  g.fillStyle = '#eceae6'; g.fillRect(0, 0, 512, 512);
  const cols = 8, rows = 8, w = 512 / cols, h = 512 / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const black = (i + j) % 2 === 0, x = i * w, y = j * h, sk = (R() - 0.5) * 10;
    g.fillStyle = black ? '#2a2422' : '#f4f2ee';
    g.beginPath(); g.moveTo(x + 3 + sk, y + 3); g.lineTo(x + w - 3, y + 3); g.lineTo(x + w - 3 - sk, y + h - 3); g.lineTo(x + 3, y + h - 3); g.closePath(); g.fill();
    if (black) { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + R() * w, y); g.lineTo(x + R() * w, y + h); g.stroke(); }
  }
  return tex(c);
}
function travertine() {
  const [c, g] = cnv(512); const R = rng(40);
  g.fillStyle = '#e3dccf'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) { g.fillStyle = `rgba(${R() < 0.5 ? '255,250,240' : '170,150,125'},${R() * 0.1})`; g.fillRect(0, y, 512, 1 + R() * 2); }
  g.strokeStyle = 'rgba(120,105,90,0.5)'; g.lineWidth = 1.5; g.strokeRect(0, 0, 512, 512);
  return tex(c);
}
function taupeOak() {
  const [c, g] = cnv(512); const R = rng(50);
  g.fillStyle = '#b6a188'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 170; i++) { let x = R() * 512; g.strokeStyle = R() < 0.6 ? `rgba(70,50,35,${0.04 + R() * 0.09})` : `rgba(255,240,220,${0.03 + R() * 0.05})`; g.lineWidth = 0.5 + R() * 1.4; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) { x += (R() - 0.5) * 2.5; g.lineTo(x, y); } g.stroke(); }
  return tex(c);
}

export function buildWetRooms(ctx) {
  const { box, mesh, rod, lamp, collide, group, M, H, mirrorMat, frame, small } = ctx;
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const T = { whiteRed: squareTiles('#f3f1ed', '#d8897d'), whiteGrey: squareTiles('#f3f1ed', '#c9c6c1'), terrazzo: terrazzo(), marble: redMarble(), mosaic: mosaic(), trav: travertine(), oak: taupeOak() };
  const W = {
    white: S({ color: '#f6f5f2', roughness: 0.25 }), pink: S({ color: '#dba39b', roughness: 0.7 }), blue: S({ color: '#9fb0c4', roughness: 1 }),
    concrete: S({ color: '#cfcdc8', roughness: 0.9 }), steel: S({ color: '#bfc0c0', roughness: 0.25, metalness: 1 }), black: S({ color: '#161616', roughness: 0.4, metalness: 0.5 }),
    oak: S({ map: T.oak, roughness: 0.6 }), darkWood: S({ map: T.oak, color: '#5a4334', roughness: 0.5 }), dark: S({ color: '#2e2a27', roughness: 0.9 }),
    glassBlock: new THREE.MeshStandardMaterial({ color: '#e6ecec', metalness: 0.85, roughness: 0.12, bumpMap: glassBlockBump(), bumpScale: 3, transparent: true, opacity: 0.9 }),
    wicker: S({ color: '#c9ad85', roughness: 1, bumpMap: M.sofa.bumpMap, bumpScale: 1.2 }), towel: S({ color: '#f1efea', roughness: 1 }),
    burgundy: S({ color: '#6a1f22', roughness: 0.4 }), tan: S({ color: '#c79e77', roughness: 0.6 }), glowDisc: new THREE.MeshBasicMaterial({ color: '#fff3df' }),
    doorGlass: S({ color: '#1c1f22', roughness: 0.1, metalness: 0.4 }),
  };
  W.glassBlock.userData.env = 1.5;
  // a thin finish panel whose texture keeps a real tile size (metres per texture repeat)
  const tiled = (t, size, extra, x0, x1, y0, y1, z0, z1) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const tx = t.clone(); tx.needsUpdate = true;
    if (dy <= dx && dy <= dz) tx.repeat.set(dx / size, dz / size);                 // floor
    else tx.repeat.set(Math.max(dx, dz) / size, dy / size);                       // wall
    const m = box(S({ map: tx, roughness: 0.3, ...extra }), x0, x1, y0, y1, z0, z1);
    m.castShadow = false;
    return m;
  };
  const E = 0.008; // finish thickness
  const spot = (x, z) => { const d = mesh(new THREE.CircleGeometry(0.045, 20), W.glowDisc); d.rotation.x = Math.PI / 2; d.position.set(x, H - 0.002, z); d.castShadow = false; };

  // ---- fixtures (local frame: back on z = 0, projecting to +z)
  const toilet = (x, z, rot, plateMat = W.white) => {
    const g = frame(x, z, rot);
    const bowl = mesh(new THREE.SphereGeometry(0.2, 24, 16), W.white, g); bowl.scale.set(0.92, 0.8, 1.35); bowl.position.set(0, 0.3, 0.3);
    box(W.white, -0.18, 0.18, 0.2, 0.42, 0, 0.3, 0.05, g);
    const lid = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 28), W.white, g); lid.scale.set(0.95, 1, 1.35); lid.position.set(0, 0.435, 0.3);
    box(plateMat, -0.13, 0.13, 0.95, 1.12, 0, 0.012, 0.01, g);
    for (const dx of [-0.045, 0.05]) { const b = mesh(new THREE.CylinderGeometry(dx < 0 ? 0.03 : 0.045, dx < 0 ? 0.03 : 0.045, 0.004, 20), W.steel, g); b.rotation.x = Math.PI / 2; b.position.set(dx, 1.035, 0.014); }
    box(W.steel, -0.4, -0.37, 0.72, 0.9, 0.0, 0.03, 0, g); // hygienic shower
    return g;
  };
  const basin = (g, x, y, z, w = 0.5, d = 0.36) => {
    box(W.white, x - w / 2, x + w / 2, y, y + 0.13, z - d / 2, z + d / 2, 0.04, g);
    box(S({ color: '#dcdad6', roughness: 0.2 }), x - w / 2 + 0.03, x + w / 2 - 0.03, y + 0.128, y + 0.132, z - d / 2 + 0.03, z + d / 2 - 0.03, 0, g);
  };
  const wallTap = (g, x, y, mat = W.steel) => { // spout from the wall (z = 0) + two handles
    box(mat, x - 0.012, x + 0.012, y, y + 0.024, 0, 0.17, 0, g);
    for (const dx of [-0.1, 0.1]) { const k = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 16), mat, g); k.rotation.x = Math.PI / 2; k.position.set(x + dx, y + 0.012, 0.02); }
  };
  const ovalMirror = (g, x, yb, w, hgt, z = 0.012) => {
    const st = (ww, hh) => { const r = ww / 2, sh = new THREE.Shape(); sh.absarc(0, hh - r, r, 0, Math.PI, false); sh.absarc(0, r, r, Math.PI, Math.PI * 2, false); sh.closePath(); return sh; };
    const fr = mesh(new THREE.ShapeGeometry(st(w + 0.03, hgt + 0.03), 32), W.black, g); fr.position.set(x, yb - 0.015, z); fr.castShadow = false;
    const m = mesh(new THREE.ShapeGeometry(st(w, hgt), 32), mirrorMat, g); m.position.set(x, yb, z + 0.004); m.castShadow = false;
  };
  const machine = (x0, x1, y0, z0, z1, front) => { // washer / dryer; front = +1: door faces +X, 0: faces −Z ... here always faces `front` axis
    box(W.white, x0, x1, y0, y0 + 0.85, z0, z1, 0.02);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const ring = mesh(new THREE.TorusGeometry(0.19, 0.03, 10, 36), S({ color: '#d8d8d6', roughness: 0.3, metalness: 0.6 }));
    const glass = mesh(new THREE.CircleGeometry(0.17, 32), W.doorGlass);
    const strip = [0.03, 0.1];
    if (front === 'x') { ring.rotation.y = Math.PI / 2; glass.rotation.y = Math.PI / 2; ring.position.set(x1 + 0.005, y0 + 0.4, cz); glass.position.set(x1 + 0.012, y0 + 0.4, cz); box(W.dark, x1, x1 + 0.003, y0 + 0.85 - strip[1], y0 + 0.85 - strip[0], z0 + 0.3, z1 - 0.04); }
    else { ring.position.set(cx, y0 + 0.4, z1 + 0.005); glass.position.set(cx, y0 + 0.4, z1 + 0.012); box(W.dark, x0 + 0.3, x1 - 0.04, y0 + 0.85 - strip[1], y0 + 0.85 - strip[0], z1, z1 + 0.003); }
  };
  // tall taupe-oak wardrobe run with long black handles. axis 'z': runs along Z with the front facing `dir` on X; axis 'x': runs along X, front facing `dir` on Z
  const run = (axis, a0, a1, back, depth, dir, doors, opts = {}) => {
    const f = back + dir * depth, lo = Math.min(back, f), hi = Math.max(back, f);
    const bx = (mat, ua, ub, ya, yb, da, db) => axis === 'z' ? box(mat, Math.min(da, db), Math.max(da, db), ya, yb, ua, ub) : box(mat, ua, ub, ya, yb, Math.min(da, db), Math.max(da, db));
    bx(W.dark, a0 + 0.02, a1 - 0.02, 0, 0.07, back, f - dir * 0.03);
    const w = (a1 - a0) / doors;
    for (let i = 0; i < doors; i++) {
      const u0 = a0 + i * w, u1 = u0 + w;
      if (opts.open && opts.open.includes(i)) { // open lit shelves
        bx(W.oak, u0, u1, 0.07, H, back, back + dir * 0.02);
        bx(W.oak, u0, u0 + 0.02, 0.07, H, back, f); bx(W.oak, u1 - 0.02, u1, 0.07, H, back, f);
        for (const y of [0.07, 0.5, 0.9, 1.3, 1.7, 2.1, 2.45]) { bx(W.oak, u0, u1, y, y + 0.025, back, f); if (y > 0.4 && y < 2.4) bx(M.glow, u0 + 0.03, u1 - 0.03, y - 0.005, y, back + dir * 0.03, back + dir * 0.045); }
        bx(W.oak, u0, u1, 2.47, H, back, f);
        for (let k = 0; k < 3; k++) bx(k % 2 ? W.towel : S({ color: '#b9a68c', roughness: 1 }), u0 + 0.06, u1 - 0.06, 0.925 + k * 0.05, 0.97 + k * 0.05, back + dir * 0.08, f - dir * 0.06);
        bx(S({ color: '#8d7a66', roughness: 1 }), u0 + 0.08, u1 - 0.1, 1.325, 1.5, back + dir * 0.1, f - dir * 0.08);
        continue;
      }
      bx(W.oak, u0 + 0.0015, u1 - 0.0015, 0.07, 2.46, back, f);
      bx(W.oak, u0 + 0.0015, u1 - 0.0015, 2.465, H, back, f);
      if (i % 2 === 0 && i + 1 < doors || doors === 1) { const u = doors === 1 ? u1 - 0.06 : u1; for (const du of (doors === 1 ? [0] : [-0.04, 0.04])) bx(W.black, u + du - 0.009, u + du + 0.009, 0.95, 1.95, f, f + dir * 0.028); }
    }
    if (axis === 'z') collide(lo, hi, a0, a1); else collide(a0, a1, lo, hi);
  };

  // =====================================================================
  // BATHROOM by the living room (4.65 m²): pink, white tiles with red joints, glass blocks
  // X 0.343 … 2.25, Z 7.611 … 10.0
  // =====================================================================
  {
    const x0 = 0.343, x1 = 2.25, z0 = 7.611, z1 = 10.0, hT = 1.25;
    tiled(T.terrazzo, 0.9, { roughness: 0.35 }, x0, x1, 0, 0.006, z0, z1);
    tiled(T.whiteRed, 0.6, {}, x0, x0 + E, 0, hT, z0, z1);                         // west, lower
    box(W.blue, x0, x0 + E, hT, H, z0, z1);                                        // west, upper: blue-grey
    box(W.concrete, x1 - E, x1, 0, hT, z0, 9.05);                                  // east, lower: concrete
    box(W.pink, x1 - E, x1, hT, H, z0, 9.05);                                      // east, upper: pink panels
    box(W.dark, x1 - E - 0.001, x1 - E, hT, H, 8.349, 8.351);
    tiled(T.whiteRed, 0.6, {}, x1 - E, x1, 0, H, 9.05, z1);                        // shower walls
    tiled(T.whiteRed, 0.6, {}, x0, x1, 0, H, z1 - E, z1);
    tiled(T.whiteRed, 0.6, {}, x0, 1.0, 0, hT, z0, z0 + E);
    tiled(T.whiteRed, 0.6, {}, 1.86, x1, 0, hT, z0, z0 + E);
    // glass-block screen in front of the shower
    { const tx = W.glassBlock.bumpMap; tx.repeat.set(1.15 / 0.38, 2.4 / 0.38); box(W.glassBlock, x0, 1.5, 0, 2.4, 9.02, 9.1); collide(x0, 1.5, 9.0, 9.12); }
    { const arm = [x1 - 0.02, 2.15, 9.55]; rod(W.steel, arm, [x1 - 0.42, 2.15, 9.55], 0.012); const hd = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.015, 28), W.steel); hd.position.set(x1 - 0.42, 2.13, 9.55); box(W.steel, x1 - 0.03, x1 - E, 1.0, 1.2, 9.5, 9.6); }
    // floating pink vanity, terrazzo top, vessel basin, oval mirror, two wall lights (west wall)
    {
      const g = frame(x0 + E, 8.25, Math.PI / 2);
      box(W.pink, -0.5, 0.5, 0.5, 0.74, 0, 0.45, 0, g);
      box(W.dark, -0.003, 0.003, 0.52, 0.72, 0.45, 0.452, 0, g);
      box(S({ map: T.terrazzo, roughness: 0.3 }), -0.52, 0.52, 0.74, 0.77, 0, 0.47, 0, g);
      basin(g, 0, 0.77, 0.25);
      wallTap(g, 0, 1.0);
      ovalMirror(g, 0, 1.12, 0.5, 1.2);
      for (const sx of [-0.42, 0.42]) {
        box(W.tan, sx - 0.035, sx + 0.035, 1.42, 1.6, 0.0, 0.07, 0.02, g);
        const cup = mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.2, 18), W.burgundy, g); cup.position.set(sx, 1.72, 0.06);
        const gl = mesh(new THREE.CircleGeometry(0.04, 16), W.glowDisc, g); gl.rotation.x = -Math.PI / 2; gl.position.set(sx, 1.822, 0.06);
      }
      box(W.black, -0.4, -0.34, 0.77, 0.9, 0.12, 0.18, 0.01, g);
      collide(x0, x0 + 0.5, 7.73, 8.77);
    }
    toilet(x1 - E, 8.75, -Math.PI / 2);
    collide(x1 - 0.58, x1, 8.55, 8.95);
    // bathrobe on a hook
    box(W.towel, x1 - 0.1, x1 - E, 0.75, 1.75, 7.8, 8.1, 0.04);
    spot(1.3, 8.2); spot(1.3, 9.55);
    lamp(1.3, 2.5, 8.6, 1.6, 4.5, '#fff0df');
  }

  // =====================================================================
  // BATHROOM of the main bedroom (4.54 m²): burgundy marble, travertine, mosaic, free-standing tub
  // X 2.88 … 5.639, Z 8.343 … 10.0
  // =====================================================================
  {
    const x0 = 2.88, x1 = 5.639, z0 = 8.343, z1 = 10.0, hM = 1.2;
    tiled(T.trav, 0.8, { roughness: 0.4 }, x0, x1, 0, 0.006, z0, z1);
    const marble = { roughness: 0.12 };
    tiled(T.marble, 1.4, marble, x0, x0 + E, 0, hM, z0, z1);
    tiled(T.marble, 1.4, marble, x1 - E, x1, 0, hM, z0, z1);
    tiled(T.marble, 1.4, marble, x0, x1, 0, hM, z1 - E, z1);
    tiled(T.marble, 1.4, marble, x0, 3.72, 0, hM, z0, z0 + E);
    tiled(T.marble, 1.4, marble, 4.72, x1, 0, hM, z0, z0 + E);
    tiled(T.mosaic, 0.55, { roughness: 0.3 }, x0, x0 + E, hM, H, z0, z1);          // west: mosaic above the vanity
    tiled(T.trav, 0.9, { roughness: 0.4 }, x1 - E, x1, hM, H, z0, z1);
    tiled(T.trav, 0.9, { roughness: 0.4 }, x0, x1, hM, H, z1 - E, z1);
    // dark wood vanity with a white top, steel mirror cabinets above (west wall)
    {
      const g = frame(x0 + E, 9.0, Math.PI / 2);
      box(W.darkWood, -0.55, 0.55, 0.3, 0.8, 0, 0.5, 0, g);
      box(W.dark, -0.002, 0.002, 0.32, 0.78, 0.5, 0.502, 0, g);
      box(W.white, -0.57, 0.57, 0.8, 0.84, 0, 0.52, 0.01, g);
      box(S({ color: '#dcdad6', roughness: 0.2 }), -0.3, 0.3, 0.841, 0.843, 0.12, 0.42, 0, g);
      wallTap(g, 0, 1.02);
      box(mirrorMat, -0.57, 0.57, 1.45, 2.05, 0, 0.14, 0, g);
      for (const u of [-0.19, 0.19]) box(W.dark, u - 0.0015, u + 0.0015, 1.45, 2.05, 0.14, 0.141, 0, g);
      box(M.glow, -0.55, 0.55, 1.44, 1.447, 0.02, 0.04, 0, g);
      box(W.towel, 0.6, 0.63, 1.0, 1.4, 0.02, 0.2, 0.01, g);
      collide(x0, x0 + 0.55, 8.43, 9.57);
    }
    toilet(3.62, z1 - E, Math.PI, W.white);
    collide(3.42, 3.82, 9.42, z1);
    // free-standing oval tub with a floor-mounted mixer and a small round table
    {
      const cx = 4.82, cz = 9.52, a = 0.74, b = 0.4, h = 0.58;
      const outer = mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), W.white); outer.scale.set(a, h * 0.95, b); outer.position.set(cx, h, cz);
      const rim = mesh(new THREE.TorusGeometry(1, 0.035, 10, 48), W.white); rim.rotation.x = Math.PI / 2; rim.scale.set(a - 0.02, b - 0.02, 1); rim.position.set(cx, h, cz);
      const inner = mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f1f0ec', roughness: 0.2, side: THREE.BackSide })); inner.scale.set(a - 0.06, h * 0.8, b - 0.06); inner.position.set(cx, h, cz); inner.castShadow = false;
      rod(W.steel, [5.52, 0, 9.1], [5.52, 0.95, 9.1], 0.014); rod(W.steel, [5.52, 0.93, 9.1], [5.36, 0.93, 9.22], 0.011);
      mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 28), W.white).position.set(5.36, 0.47, 8.72);
      mesh(new THREE.CylinderGeometry(0.03, 0.09, 0.46, 16), W.white).position.set(5.36, 0.23, 8.72);
      collide(cx - a, cx + a, cz - b, z1);
      collide(5.19, 5.53, 8.55, 8.89);
    }
    // chandelier of white glass leaves on brass
    {
      const x = 4.6, z = 9.1, n = small ? 40 : 90;
      const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.12), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff3df', emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.2 }), n);
      const o = new THREE.Object3D(); const R = rng(77);
      for (let i = 0; i < n; i++) { const tier = i % 3, rad = 0.28 - tier * 0.08, an = R() * 6.283; o.position.set(x + Math.cos(an) * rad, H - 0.42 - tier * 0.13 + R() * 0.05, z + Math.sin(an) * rad); o.rotation.set(0, an, 0); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix); }
      leaves.castShadow = false; group.add(leaves);
      rod(M.brass, [x, H - 0.35, z], [x, H, z], 0.006);
      lamp(x, 2.35, z, 1.8, 4.5, '#fff0dc');
    }
  }

  // =====================================================================
  // WC + LAUNDRY (3.55 m²): X −3.954 … −1.87, Z 4.676 … 5.972, plus the niche X −3.954 … −2.796, Z 5.972 … 6.713
  // =====================================================================
  {
    const x0 = -3.954, x1 = -1.87, z0 = 4.676, z1 = 5.972, xn = -2.796, zn = 6.713, hT = 1.25;
    tiled(T.terrazzo, 0.9, { roughness: 0.35 }, x0, x1, 0, 0.006, z0, z1);
    tiled(T.terrazzo, 0.9, { roughness: 0.35 }, x0, xn, 0, 0.006, z1, zn);
    tiled(T.whiteGrey, 0.6, {}, x0, x0 + E, 0, hT, z0, zn);
    tiled(T.whiteGrey, 0.6, {}, x0, x1, 0, hT, z0, z0 + E);
    tiled(T.whiteGrey, 0.6, {}, xn, x1, 0, hT, z1 - E, z1);
    box(W.concrete, x0, x0 + E, hT, H, z0, z1);
    toilet(x0 + E, 5.5, Math.PI / 2);
    collide(x0, x0 + 0.58, 5.3, 5.7);
    { // small basin cabinet on the north wall with a mirror cabinet above
      const g = frame(-3.25, z0 + E, 0);
      box(W.oak, -0.4, 0.4, 0.3, 0.8, 0, 0.42, 0, g);
      box(S({ map: T.terrazzo, roughness: 0.3 }), -0.42, 0.42, 0.8, 0.83, 0, 0.44, 0, g);
      box(S({ color: '#dcdad6', roughness: 0.2 }), -0.18, 0.18, 0.831, 0.833, 0.12, 0.34, 0, g);
      wallTap(g, 0, 0.98, W.black);
      box(mirrorMat, -0.4, 0.4, 1.3, 1.95, 0, 0.13, 0, g);
      box(W.dark, -0.0015, 0.0015, 1.3, 1.95, 0.13, 0.131, 0, g);
      collide(-3.67, -2.83, z0, z0 + 0.46);
    }
    // laundry niche: stacked washer and dryer in taupe oak, wicker basket, towel rail
    box(W.oak, x0, x0 + 0.03, 0, H, z1 + 0.02, zn);
    box(W.oak, x0, x0 + 0.7, 0, H, z1 + 0.02, z1 + 0.05);
    box(W.oak, x0, x0 + 0.7, 1.82, 1.85, z1 + 0.02, zn);
    box(W.oak, x0, x0 + 0.7, 2.35, H, z1 + 0.02, zn);
    machine(x0 + 0.05, x0 + 0.65, 0.06, 6.08, 6.68, 'x');
    machine(x0 + 0.05, x0 + 0.65, 0.93, 6.08, 6.68, 'x');
    collide(x0, x0 + 0.7, z1 + 0.02, zn);
    box(W.wicker, -3.16, -2.84, 0, 0.55, 6.3, 6.66, 0.03);
    for (let k = 0; k < 5; k++) rod(W.steel, [xn - 0.03, 1.15 + k * 0.09, 6.1], [xn - 0.03, 1.15 + k * 0.09, 6.6], 0.008);
    spot(-2.9, 5.3); spot(-3.3, 6.35);
    lamp(-2.9, 2.5, 5.4, 1.5, 4.2, '#fff0df');
  }

  // =====================================================================
  // WARDROBE by the entrance (3.92 m²): X −1.787 … −0.09, Z 3.583 … 5.972
  // =====================================================================
  run('z', 3.62, 5.93, -0.093, 0.45, -1, 5, { open: [2] });
  run('z', 3.62, 4.72, -1.787, 0.3, 1, 2, { open: [0, 1] });
  box(M.glow, -1.2, -0.7, H - 0.004, H, 4.3, 5.2);
  lamp(-0.95, 2.6, 4.8, 1.2, 3.5, '#ffe9cf');

  // =====================================================================
  // WARDROBE of the main bedroom (4.49 m²): X 2.88 … 5.64, Z 6.6 … 8.2
  // =====================================================================
  run('z', 6.62, 8.18, 2.88, 0.55, 1, 4);
  run('x', 3.84, 4.76, 6.772, 0.45, 1, 2, { open: [0, 1] });
  { // hanging rail niche between the two runs
    box(W.oak, 3.45, 3.83, 0.0, H, 6.6, 6.62);
    rod(W.steel, [3.45, 1.9, 6.85], [3.83, 1.9, 6.85], 0.012);
    for (let k = 0; k < 4; k++) box(k % 2 ? W.towel : S({ color: '#6f6257', roughness: 1 }), 3.5 + k * 0.08, 3.53 + k * 0.08, 0.9, 1.86, 6.66, 7.05, 0.012);
  }
  box(M.glow, 3.9, 5.0, H - 0.004, H, 7.5, 7.56);
  lamp(4.3, 2.6, 7.6, 1.2, 3.5, '#ffe9cf');

  // =====================================================================
  // LOGGIA (2.95 m²), after the GreenLine balcony page: X 9.0 … 10.185, Z 0 … 3.05
  // =====================================================================
  {
    const x0 = 9.0, x1 = 10.185, z0 = 0, z1 = 3.05, t = 0.01;
    box(W.oak, x0, x1, 0, H, z0, z0 + t);                                    // wood cladding on the end walls
    box(W.oak, x0, x1, 0, H, z1 - t, z1);
    box(W.oak, x0, x0 + t, 0, H, 1.78, z1);                                  // and beside the door and the window
    box(W.oak, x0, x0 + t, 0, H, z0, 0.23);
    box(W.oak, x1 - t, x1, 0, H, z0, 0.3);
    box(W.oak, x1 - t, x1, 0, H, 2.55, z1);
    // horizontal blinds in front of the window (slats tilted, a few raised at the bottom like the render)
    {
      const n = small ? 30 : 48, top = 2.72, pitch = 0.038;
      const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.034, 0.003, 2.26), S({ color: '#d5d3cf', roughness: 0.5 }), n);
      const o = new THREE.Object3D();
      for (let i = 0; i < n; i++) { o.position.set(x1 - 0.06, top - i * pitch, 1.425); o.rotation.set(0, 0, 0.55); o.updateMatrix(); slats.setMatrixAt(i, o.matrix); }
      group.add(slats);
      box(W.white, x1 - 0.085, x1 - 0.035, top + 0.02, top + 0.05, 0.29, 2.56);
      for (const z of [0.6, 2.25]) rod(W.towel, [x1 - 0.06, top, z], [x1 - 0.06, top - n * pitch, z], 0.0015);
    }
    // chest freezer at the north end
    box(W.white, 9.32, 10.02, 0.02, 0.8, 0.06, 0.62, 0.02);
    box(W.white, 9.31, 10.03, 0.8, 0.86, 0.05, 0.63, 0.015);
    box(W.dark, 9.32, 10.02, 0.795, 0.8, 0.62, 0.621);
    box(W.steel, 9.6, 9.74, 0.72, 0.735, 0.62, 0.635);
    collide(9.3, 10.03, 0.0, 0.63);
    // console on a black metal frame at the south end
    box(M.lacquer, 9.22, 10.02, 0.74, 0.92, 2.7, 3.03);
    for (const x of [9.42, 9.62, 9.82]) box(W.dark, x - 0.0015, x + 0.0015, 0.75, 0.91, 2.699, 2.7);
    for (const x of [9.4, 9.84]) {
      box(W.black, x - 0.009, x + 0.009, 0, 0.94, 2.69, 2.708);
      box(W.black, x - 0.009, x + 0.009, 0, 0.018, 2.69, 3.03);
      box(W.black, x - 0.009, x + 0.009, 0.922, 0.94, 2.69, 3.03);
    }
    collide(9.22, 10.02, 2.68, z1);
    // surface-mounted ceiling light
    mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 20), W.white).position.set(9.6, H - 0.05, 1.5);
    const d = mesh(new THREE.CircleGeometry(0.045, 20), W.glowDisc); d.rotation.x = Math.PI / 2; d.position.set(9.6, H - 0.101, 1.5); d.castShadow = false;
  }
}
