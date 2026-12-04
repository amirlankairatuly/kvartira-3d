// Interior materials, after the GreenLine Aurora design renders. All textures generated in code.
import * as THREE from 'three';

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
function cnv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true, rep = [1, 1]) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Chevron oak parquet (planks 100 × 600 mm, 45°), light natural oak like the GreenLine floor.
// One tile = 0.849 m (two columns) × 2.404 m (17 planks per column).
export function chevronFloor(small) {
  const W = small ? 384 : 640, tileW = 0.8485, tileH = 2.4042;
  const H = Math.round(W * tileH / tileW);
  const [c, g] = cnv(W, H);
  const id = g.createImageData(W, H), d = id.data;
  const R = rng(3);
  const colW = tileW / 2, pitch = 0.1 / Math.SQRT1_2, n = 17;
  const tones = [];
  for (let i = 0; i < 2 * n + 4; i++) tones.push([0.94 + R() * 0.1, R() * 1000, (R() - 0.5) * 0.04]);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const x = (px / W) * tileW, y = (py / H) * tileH;
      const col = x < colW ? 0 : 1;
      const lx = x - col * colW;
      const s = col === 0 ? 1 : -1;
      const along = col === 0 ? y + lx : y + (colW - lx); // chevron: both columns rise to the seam
      const k = Math.floor(along / pitch);
      const f = along / pitch - k;
      const idx = ((k % n) + n) % n + col * n;
      const [tone, seed, hueShift] = tones[idx];
      // grain runs along the plank: coordinate across the plank is f, along is (y - x*s)
      const u = (y - s * lx) * 40 + seed;
      const grain = 0.03 * Math.sin(u * 0.7 + Math.sin(f * 9 + seed) * 2) + 0.02 * Math.sin(f * 60 + seed);
      let r = 196, gg = 163, b = 122;
      const m = tone + grain;
      r *= m + hueShift; gg *= m; b *= m - hueShift * 0.5;
      // joints
      const edge = Math.min(f, 1 - f) * pitch;
      const seam = Math.min(lx, colW - lx);
      if (edge < 0.0012 || seam < 0.0012) { r *= 0.72; gg *= 0.72; b *= 0.72; }
      const o = (py * W + px) * 4;
      d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
  const t = tex(c);
  t.userData.tile = [tileW, tileH];
  return t;
}

function noiseBump(size, seed, loops) {
  const [c, g] = cnv(size);
  const R = rng(seed);
  g.fillStyle = '#808080'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < loops; i++) {
    const x = R() * size, y = R() * size, r = 1 + R() * 2.5;
    g.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)';
    g.lineWidth = 0.8 + R();
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  }
  return tex(c, false, [6, 6]);
}

function woodTex(base, seed, dark = false) {
  const [c, g] = cnv(512);
  const R = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    let x = R() * 512;
    g.strokeStyle = R() < 0.6 ? `rgba(${dark ? '20,10,5' : '80,55,30'},${0.05 + R() * 0.1})` : `rgba(255,240,220,${0.03 + R() * 0.05})`;
    g.lineWidth = 0.5 + R() * 1.5;
    g.beginPath(); g.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) { x += (R() - 0.5) * 3; g.lineTo(x, y); }
    g.stroke();
  }
  return tex(c, true, [1, 1]);
}

function stoneTex(seed) { // warm cream stone / travertine look
  const [c, g] = cnv(1024);
  const R = rng(seed);
  g.fillStyle = '#e4d9c7'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1400; i++) {
    const x = R() * 1024, y = R() * 1024, rx = 10 + R() * 60, ry = 2 + R() * 8;
    g.fillStyle = R() < 0.5 ? `rgba(255,250,240,${0.05 + R() * 0.06})` : `rgba(170,145,110,${0.03 + R() * 0.05})`;
    g.beginPath(); g.ellipse(x, y, rx, ry, (R() - 0.5) * 0.3, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 9; i++) { // soft veins
    let x = R() * 1024, y = 0;
    g.strokeStyle = `rgba(160,135,100,${0.08 + R() * 0.08})`;
    g.lineWidth = 1 + R() * 2;
    g.beginPath(); g.moveTo(x, y);
    while (y < 1024) { x += (R() - 0.5) * 40; y += 20 + R() * 30; g.lineTo(x, y); }
    g.stroke();
  }
  return tex(c);
}

function marbleTex(seed) {
  const [c, g] = cnv(1024);
  const R = rng(seed);
  g.fillStyle = '#f2f0ec'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 14; i++) {
    let x = R() * 1024, y = R() * 1024;
    g.strokeStyle = `rgba(150,145,140,${0.12 + R() * 0.15})`;
    g.lineWidth = 0.6 + R() * 1.8;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 30; k++) { x += 20 + R() * 25; y += (R() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  return tex(c);
}

function greenTiles(seed) { // vertical 75 × 300 mm glazed tiles, 2 mm joints. tile = 0.6 m × 0.6 m
  const [c, g] = cnv(512);
  const R = rng(seed);
  g.fillStyle = '#d8d4c8'; g.fillRect(0, 0, 512, 512);
  const tw = 512 / 8, th = 512 / 2;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 8; col++) {
    const x = col * tw, y = row * th - (col % 2 ? th / 2 : 0);
    const l = 38 + R() * 10;
    const grad = g.createLinearGradient(x, y, x + tw, y + th);
    grad.addColorStop(0, `hsl(${100 + R() * 14}, ${12 + R() * 6}%, ${l + 8}%)`);
    grad.addColorStop(0.5, `hsl(${100 + R() * 14}, ${14 + R() * 6}%, ${l}%)`);
    grad.addColorStop(1, `hsl(${100 + R() * 14}, ${12 + R() * 6}%, ${l + 5}%)`);
    g.fillStyle = grad;
    g.fillRect(x + 1.5, y + 1.5, tw - 3, th - 3);
    for (let k = 0; k < 12; k++) {
      g.fillStyle = `rgba(255,255,255,${R() * 0.08})`;
      g.fillRect(x + 2 + R() * (tw - 8), y + 2 + R() * (th - 8), 2 + R() * 6, 10 + R() * 50);
    }
  }
  return tex(c);
}

function rugTex(seed) { // distressed rug: ivory ground, worn patches of rust, terracotta and warm grey
  const [c, g] = cnv(1024, 1024);
  const R = rng(seed);
  g.fillStyle = '#d9cebc'; g.fillRect(0, 0, 1024, 1024);
  const cols = ['176,112,78', '150,90,66', '196,160,128', '128,118,110', '205,188,165', '170,135,105'];
  for (let k = 0; k < 260; k++) { // patches made of many small strokes -> worn, woven look
    const cx = R() * 1024, cy = R() * 1024, rad = 20 + R() * 90, col = cols[Math.floor(R() * cols.length)];
    const n = 120 + Math.floor(R() * 260);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * rad;
      const x = cx + Math.cos(a) * d * 1.3, y = cy + Math.sin(a) * d;
      g.fillStyle = `rgba(${col},${0.18 + R() * 0.4})`;
      g.fillRect(x, y, 1 + R() * 7, 1 + R() * 3);
    }
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,250,240,${R() * 0.25})`; g.fillRect(R() * 1024, R() * 1024, 1 + R() * 5, 1); }
  for (let y = 0; y < 1024; y += 3) { g.fillStyle = `rgba(90,70,50,${R() * 0.04})`; g.fillRect(0, y, 1024, 1); }
  return tex(c);
}

function weaveBump(seed, rep) { // woven fabric bump
  const [c, g] = cnv(128);
  const R = rng(seed);
  for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) {
    const v = ((x / 4 + y / 4) % 2 ? 150 : 100) + R() * 40;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4);
  }
  return tex(c, false, rep);
}

function linenTex() { // woven tan curtain cloth
  const [c, g] = cnv(256);
  const R = rng(77);
  g.fillStyle = '#cbb08a'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) {
    const odd = (x / 4 + y / 4) % 2;
    g.fillStyle = odd ? `rgba(255,235,200,${0.1 + R() * 0.12})` : `rgba(90,60,30,${0.08 + R() * 0.12})`;
    g.fillRect(x, y, 4, 4);
  }
  return tex(c, true, [14, 40]);
}

function ribBump() { // ribs for the knitted pendant shades
  const [c, g] = cnv(32, 4);
  const gr = g.createLinearGradient(0, 0, 32, 0);
  gr.addColorStop(0, '#404040'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#404040');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 4);
  return tex(c, false, [170, 1]);
}

function gradTex(kind) { // glow falloffs for additive light-spill planes
  const [c, g] = cnv(256);
  let gr;
  if (kind === 'radial') { gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#8a8a8a'); gr.addColorStop(1, '#000000'); }
  else { gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#9a9a9a'); gr.addColorStop(0.6, '#303030'); gr.addColorStop(1, '#000000'); }
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function shadowTex() { // soft contact shadow, alpha in the red channel
  const [c, g] = cnv(128);
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function skylineTex() { // hazy city seen through the sheer curtain
  const [c, g] = cnv(2048, 512);
  const R = rng(123);
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#c9d6e2'); sky.addColorStop(0.55, '#e6e9ea'); sky.addColorStop(1, '#dcdad4');
  g.fillStyle = sky; g.fillRect(0, 0, 2048, 512);
  for (let layer = 0; layer < 3; layer++) {
    const base = 300 + layer * 55, alpha = 0.25 + layer * 0.2;
    let x = 0;
    while (x < 2048) {
      const w = 18 + R() * 60, h = (layer === 0 ? 60 : 30) + R() * (layer === 0 ? 220 : 130 - layer * 20);
      const v = 105 + layer * 14 + R() * 25;
      g.fillStyle = `rgba(${v},${v + 4},${v + 10},${alpha})`;
      g.fillRect(x, base - h, w, h + 220);
      g.fillStyle = `rgba(235,238,240,${0.25})`;
      for (let yy = base - h + 6; yy < base + 40; yy += 9) for (let xx = x + 3; xx < x + w - 3; xx += 6) if (R() < 0.5) g.fillRect(xx, yy, 3, 4);
      x += w + R() * 14;
    }
  }
  g.fillStyle = 'rgba(232,234,234,0.18)'; g.fillRect(0, 0, 2048, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function stripeTex() {
  const [c, g] = cnv(256);
  g.fillStyle = '#ece6da'; g.fillRect(0, 0, 256, 256);
  const cs = ['#6d5546', '#b49a84', '#2f3a30', '#c9b9a3'];
  for (let x = 0; x < 256; x += 8) { g.fillStyle = cs[(x / 8) % cs.length]; if ((x / 8) % 3 !== 0) g.fillRect(x, 0, 3, 256); }
  return tex(c);
}

function glowTex() { // warm vertical gradient for lit niches
  const [c, g] = cnv(64, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#ffe4bf'); gr.addColorStop(0.35, '#d89a62'); gr.addColorStop(1, '#4a2a18');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  return tex(c);
}

function screenTex() {
  const [c, g] = cnv(256);
  const gr = g.createLinearGradient(0, 0, 256, 256);
  gr.addColorStop(0, '#1a1b1d'); gr.addColorStop(0.45, '#0b0b0c'); gr.addColorStop(0.55, '#141516'); gr.addColorStop(1, '#070707');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return tex(c);
}

export function createInteriorMaterials(small) {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const add = (map, color, opacity = 1) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const radial = gradTex('radial'), linear = gradTex('linear');
  return {
    sofa: new THREE.MeshPhysicalMaterial({ color: '#d7cab5', roughness: 1, bumpMap: weaveBump(5, [40, 40]), bumpScale: 0.35, sheen: 0.35, sheenColor: new THREE.Color('#fff6e8') }),
    pendant: new THREE.MeshStandardMaterial({ color: '#dccbb0', roughness: 1, bumpMap: ribBump(), bumpScale: 0.7, emissive: '#5a4126', emissiveIntensity: 0.22 }),
    velvetGreen: new THREE.MeshPhysicalMaterial({ color: '#29352b', roughness: 0.8, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color('#6f846b') }),
    cushionCream: new THREE.MeshPhysicalMaterial({ color: '#e9e0d0', roughness: 0.95, bumpMap: weaveBump(8, [18, 18]), bumpScale: 0.3, sheen: 0.4, sheenColor: new THREE.Color('#ffffff') }),
    cushionStripe: S({ map: stripeTex(), roughness: 0.9 }),
    oakLight: S({ map: woodTex('#c4a783', 21), roughness: 0.55 }),
    veneer: S({ map: woodTex('#d6c4a8', 27), roughness: 0.6 }),
    veneerDeep: S({ map: woodTex('#c4b092', 29), roughness: 0.7 }),
    walnut: S({ map: woodTex('#5e3a28', 23, true), roughness: 0.45 }),
    stone: S({ map: stoneTex(31), roughness: 0.5 }),
    stoneLight: S({ map: stoneTex(33), color: '#fff8ee', roughness: 0.35 }),
    lacquer: S({ color: '#e9dfce', roughness: 0.38 }),
    greige: S({ color: '#d3c9ba', roughness: 0.5 }),
    shadow: S({ color: '#3a342e', roughness: 0.9 }),
    blackMetal: S({ color: '#1c1c1c', roughness: 0.4, metalness: 0.6 }),
    brass: S({ color: '#7a5f3d', roughness: 0.35, metalness: 0.8 }),
    steel: S({ color: '#b8b8b6', roughness: 0.25, metalness: 1 }),
    tv: S({ color: '#0c0c0d', roughness: 0.18, metalness: 0.1 }),
    glass: new THREE.MeshStandardMaterial({ color: '#d9e4de', roughness: 0.02, transparent: true, opacity: 0.3, depthWrite: false }),
    blackGlass: S({ color: '#111213', roughness: 0.08, metalness: 0.3 }),
    rug: S({ map: rugTex(41), roughness: 1, bumpMap: weaveBump(15, [60, 80]), bumpScale: 0.2 }),
    linen: new THREE.MeshStandardMaterial({ map: linenTex(), roughness: 1, side: THREE.DoubleSide }),
    sheer: new THREE.MeshStandardMaterial({ color: '#fbf7ef', roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.42, depthWrite: false, emissive: '#fff4e0', emissiveIntensity: 0.12 }),
    marble: S({ map: marbleTex(51), roughness: 0.25 }),
    quartz: S({ color: '#f1eee9', roughness: 0.3 }),
    tiles: S({ map: greenTiles(61), roughness: 0.25 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#34502c', roughness: 0.55, side: THREE.DoubleSide }),
    bark: S({ color: '#5d5146', roughness: 0.9 }),
    ceramic: S({ color: '#e9e3d8', roughness: 0.55 }),
    darkCeramic: S({ color: '#4b4038', roughness: 0.5 }),
    fabricTan: S({ color: '#c9b08d', roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: '#fff0d6', fog: false }),
    glowSoft: new THREE.MeshBasicMaterial({ color: '#f7d7ae' }),
    niche: new THREE.MeshBasicMaterial({ map: glowTex() }),
    spillWarm: add(linear, '#ffd9a8', 0.55),
    spillRadial: add(radial, '#ffd3a0', 0.5),
    contact: new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: shadowTex(), transparent: true, opacity: 0.38, depthWrite: false }),
    skyline: new THREE.MeshBasicMaterial({ map: skylineTex(), fog: false }),
    floor: chevronFloor(small),
  };
}
