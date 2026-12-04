// Materials for the empty room. All textures are generated in code (no external images).
import * as THREE from 'three';

// Small deterministic PRNG so textures are identical on every load.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function finish(c, repeatMetres, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.tile = repeatMetres; // metres covered by one texture tile
  return t;
}

// Engineered oak planks, 180 mm wide, random lengths 0.9–2.1 m, random end joints.
// One tile = 8 boards × 4.8 m, so repetition is not visible inside the room.
function oakTextures(maxSize) {
  const W = Math.min(1024, maxSize / 2), Hh = W * (4.8 / 1.44);
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d');
  const rc = document.createElement('canvas'); rc.width = W; rc.height = Hh;
  const rg = rc.getContext('2d');
  const R = rng(7);
  const boards = 8, bw = W / boards, pxPerM = Hh / 4.8;
  rg.fillStyle = '#8c8c8c'; rg.fillRect(0, 0, W, Hh);
  for (let b = 0; b < boards; b++) {
    let y = -R() * 2.0 * pxPerM;
    while (y < Hh) {
      const len = (0.9 + R() * 1.2) * pxPerM;
      const y0 = y, y1 = Math.min(Hh, y + len);
      const tone = 0.94 + R() * 0.1;
      g.fillStyle = `hsl(${31 + R() * 3}, ${21 + R() * 5}%, ${57 * tone}%)`;
      g.fillRect(b * bw, Math.max(0, y0), bw, y1 - Math.max(0, y0));
      g.save();
      g.beginPath(); g.rect(b * bw, Math.max(0, y0), bw, y1 - Math.max(0, y0)); g.clip();
      for (let i = 0; i < 46; i++) {
        let xx = b * bw + R() * bw;
        const a = 0.025 + R() * 0.06;
        g.strokeStyle = R() < 0.6 ? `rgba(70,48,28,${a})` : `rgba(255,240,215,${a * 0.7})`;
        g.lineWidth = 0.4 + R() * 1.3;
        g.beginPath(); g.moveTo(xx, y0);
        for (let yy = y0; yy <= y1 + 20; yy += 40) { xx += (R() - 0.5) * 1.6; g.lineTo(xx, yy); }
        g.stroke();
      }
      if (R() < 0.35) {
        const cx = b * bw + bw * (0.3 + R() * 0.4), cy = y0 + R() * (y1 - y0);
        for (let r = 14; r > 2; r -= 3) {
          g.strokeStyle = `rgba(75,50,30,${0.04 + (14 - r) * 0.006})`;
          g.lineWidth = 1; g.beginPath(); g.ellipse(cx, cy, r * 0.45, r * 2.4, 0, 0, Math.PI * 2); g.stroke();
        }
      }
      g.restore();
      if (y0 > 0) {
        g.fillStyle = 'rgba(45,30,16,0.45)'; g.fillRect(b * bw, y0, bw, 1.2);
        rg.fillStyle = '#e0e0e0'; rg.fillRect(b * bw, y0, bw, 1.5);
      }
      y += len;
    }
    g.fillStyle = 'rgba(45,30,16,0.45)'; g.fillRect(b * bw, 0, 1.2, Hh);
    rg.fillStyle = '#e0e0e0'; rg.fillRect(b * bw, 0, 1.5, Hh);
  }
  return { map: finish(c, [1.44, 4.8]), rough: finish(rc, [1.44, 4.8], false) };
}

// Painted plaster: very low-contrast mottling so large walls are not flat CG grey.
function plasterTexture(base, seed) {
  const size = 512;
  const [c, g] = canvas(size);
  const R = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const x = R() * size, y = R() * size, r = 0.6 + R() * 3;
    const a = 0.006 + R() * 0.01;
    g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return finish(c, [1.5, 1.5]);
}

export function createMaterials(renderer) {
  const maxA = renderer.capabilities.getMaxAnisotropy();
  const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
  const oak = oakTextures(isSmall ? 1024 : 2048);
  oak.map.anisotropy = oak.rough.anisotropy = maxA;

  const m = {
    floor: new THREE.MeshStandardMaterial({ map: oak.map, roughnessMap: oak.rough, roughness: 0.62, metalness: 0 }),
    wall: new THREE.MeshStandardMaterial({ map: plasterTexture('#ece6dc', 11), roughness: 0.92 }),
    ceiling: new THREE.MeshStandardMaterial({ map: plasterTexture('#f6f4ef', 13), roughness: 0.95 }),
    skirting: new THREE.MeshStandardMaterial({ color: '#f2efe9', roughness: 0.55 }),
    door: new THREE.MeshStandardMaterial({ color: '#ebe7e0', roughness: 0.5 }),
    doorFrame: new THREE.MeshStandardMaterial({ color: '#e6e1d9', roughness: 0.5 }),
    entranceDoor: new THREE.MeshStandardMaterial({ color: '#4b4c4e', roughness: 0.45, metalness: 0.35 }),
    metal: new THREE.MeshStandardMaterial({ color: '#9c9d9f', roughness: 0.3, metalness: 0.9 }),
    pvc: new THREE.MeshStandardMaterial({ color: '#f3f3f1', roughness: 0.35 }),
    gasket: new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: '#dfe9f0', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }),
    sill: new THREE.MeshStandardMaterial({ color: '#f6f5f2', roughness: 0.3 }),
    radiator: new THREE.MeshStandardMaterial({ color: '#f1f1ef', roughness: 0.4 }),
    plastic: new THREE.MeshStandardMaterial({ color: '#f7f7f5', roughness: 0.35 }),
    socketHole: new THREE.MeshStandardMaterial({ color: '#cfcfcc', roughness: 0.5 }),
    cable: new THREE.MeshStandardMaterial({ color: '#1e1e1e', roughness: 0.6 }),
    facade: new THREE.MeshStandardMaterial({ color: '#d9d4cb', roughness: 0.85 }),
    acUnit: new THREE.MeshStandardMaterial({ color: '#eeeeec', roughness: 0.5 }),
    ground: new THREE.MeshStandardMaterial({ color: '#c9c3b6', roughness: 1 }),
    poche: new THREE.MeshBasicMaterial({ color: '#2b2a28' }),
  };
  return m;
}
