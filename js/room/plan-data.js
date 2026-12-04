// Room data for the living room of the 4-room flat (acceptance report №113, 25.11.2026).
//
// Source: "Приложение №1 — Замер длины и ширины комнат" (report page 6), rasterised to
// assets/plan.png (1750 × 1325 px). Every wall below was traced pixel by pixel from that image.
//
// Units: plan pixels. Conversion to metres:
//   X = (px - ORIGIN.px) / PX_PER_M      (X grows to the right on the plan)
//   Z = (py - ORIGIN.py) / PX_PER_M      (Z grows downwards on the plan, i.e. away from the facade)
// Origin = inner face of the facade wall at the kitchen/living boundary.
// PX_PER_M = 108 was fitted to the tape measurements written on the plan
// (4.350 → 470 px, 3.866 → 417 px, 4.276 → 462 px, 3.272 → 351 px, 3.407 → 366 px).

export const PX_PER_M = 108;
export const ORIGIN = { px: 495, py: 137 };

export const toX = (px) => (px - ORIGIN.px) / PX_PER_M;
export const toZ = (py) => (py - ORIGIN.py) / PX_PER_M;

// Heights in metres. None of these are on the plan: see docs/MEASUREMENTS.md.
export const H = {
  ceiling: 3.0,      // assumed
  doorHead: 2.1,     // standard rough opening for 2.0 m leaves
  frontDoorHead: 2.1,
  windowSill: 0.6,   // assumed
  windowHead: 2.7,   // assumed
  skirting: 0.08,
};

// Solid walls, full height. [x0, x1, y0, y1] in plan px.
export const WALLS = [
  // exterior
  { id: 'facade-a', r: [49, 158, 116, 137] },
  { id: 'facade-b', r: [386, 631, 116, 137] },   // between kitchen and living windows
  { id: 'facade-c', r: [859, 1081, 116, 137] },
  { id: 'facade-d', r: [1309, 1616, 116, 137] },
  { id: 'ext-left', r: [49, 68, 116, 882] },
  { id: 'ext-right-a', r: [1595, 1616, 116, 171] },
  { id: 'ext-right-b', r: [1595, 1616, 411, 539] },
  { id: 'ext-right-c', r: [1595, 1616, 767, 937] },
  { id: 'ext-right-d', r: [1595, 1616, 1167, 1247] },
  { id: 'ext-bottom', r: [506, 1286, 1217, 1243] },
  { id: 'ext-bottom-r', r: [1286, 1616, 1228, 1247] },
  { id: 'kitchen-bottom', r: [49, 202, 862, 882] },
  { id: 'entry-left-a', r: [193, 202, 782, 862] },
  { id: 'entry-left-b', r: [181, 202, 862, 967] },
  { id: 'entry-bottom-a', r: [181, 266, 947, 967] },
  { id: 'entry-bottom-b', r: [378, 506, 947, 967] },
  // living ↔ bathroom / storage (bottom edge of the living room)
  { id: 'living-bottom-a', r: [506, 604, 947, 959] },
  { id: 'living-bottom-b', r: [695, 806, 945, 959] },
  { id: 'bath-left', r: [506, 532, 947, 1243] },
  { id: 'shaft-l', r: [738, 752, 945, 1243] },
  { id: 'shaft-r', r: [794, 806, 840, 1243] },
  { id: 'hall-bottom-a', r: [732, 909, 836, 850] },
  { id: 'hall-bottom-b', r: [909, 1011, 836, 868] },
  { id: 'bedrooms-split', r: [1104, 1597, 840, 851] },
  { id: 'store-bottom-a', r: [794, 904, 1023, 1038] },
  { id: 'store-bottom-b', r: [997, 1110, 1023, 1038] },
  { id: 'bath2-right', r: [1104, 1110, 1027, 1243] },
  // living right wall and hall
  { id: 'living-right', r: [965, 984, 137, 576] },
  { id: 'living-right-low', r: [965, 974, 576, 690] },
  { id: 'hall-top-a', r: [974, 1003, 566, 578] },
  { id: 'hall-top-b', r: [1100, 1128, 566, 578] },
  { id: 'hall-right-a', r: [1118, 1128, 479, 617] },
  { id: 'hall-right-b', r: [1118, 1128, 712, 850] },
  { id: 'kids-bottom', r: [1118, 1467, 479, 489] },
  { id: 'loggia-left-a', r: [1446, 1467, 137, 171] },
  { id: 'loggia-left-b', r: [1446, 1467, 321, 489] },
  { id: 'loggia-bottom', r: [1467, 1616, 466, 489] },
  // kitchen side: WC, wardrobe, kitchen/living wall
  { id: 'wc-top', r: [68, 302, 579, 588] },
  { id: 'wc-bottom', r: [68, 302, 632, 642] },
  { id: 'ward-left-a', r: [293, 302, 515, 660] },
  { id: 'ward-left-b', r: [293, 302, 753, 791] },
  { id: 'ward-top-a', r: [293, 336, 515, 524] },
  { id: 'ward-top-b', r: [428, 495, 515, 524] },
  { id: 'kitchen-living', r: [485, 495, 431, 791] },
  // 0.145 m step on the wardrobe side, 0.805 m long (both measured on the plan)
  { id: 'kitchen-living-step', r: [470, 485, 518, 606] },
  { id: 'ward-bottom-a', r: [193, 335, 782, 791] },
  { id: 'ward-bottom-b', r: [432, 495, 782, 791] },
];

// Window openings in the facade wall (sill and head walls are generated).
export const WINDOWS = [
  { id: 'win-kitchen', r: [158, 386, 116, 137], sash: 'right' },
  { id: 'win-living', r: [631, 859, 116, 137], sash: 'right' },
  { id: 'win-kids', r: [1081, 1309, 116, 137], sash: 'right' },
  // east facade (bedrooms, loggia) — side: 'east' means the wall runs along Z, outside is +X
  { id: 'win-loggia', r: [1595, 1616, 171, 411], side: 'east' },
  { id: 'win-bed1', r: [1595, 1616, 539, 767], side: 'east' },
  { id: 'win-bed2', r: [1595, 1616, 937, 1167], side: 'east' },
];

// Door openings (lintel above doorHead). kind: 'interior' | 'entrance'.
// Doors are closed unless `open` is set: { hinge: which end of the opening, dir: +1/−1 side the leaf swings to }.
export const DOORS = [
  { id: 'door-wardrobe-kitchen', r: [336, 428, 515, 524], kind: 'interior' },
  { id: 'door-wc', r: [293, 302, 660, 753], kind: 'interior', open: { hinge: 'z0', dir: -1 } },
  { id: 'door-wardrobe-entry', r: [335, 432, 782, 791], kind: 'interior', open: { hinge: 'x0', dir: 1 } },
  { id: 'door-entrance', r: [266, 378, 947, 967], kind: 'entrance' },
  { id: 'door-bath', r: [604, 695, 945, 959], kind: 'interior', open: { hinge: 'x1', dir: -1 } },
  { id: 'door-kids', r: [1003, 1100, 566, 578], kind: 'interior', open: { hinge: 'x0', dir: -1 } },
  { id: 'door-bed1', r: [1118, 1128, 617, 712], kind: 'interior', open: { hinge: 'z1', dir: 1 } },
  { id: 'door-bed2', r: [1011, 1104, 840, 851], kind: 'interior', open: { hinge: 'x0', dir: 1 } },
  { id: 'door-store', r: [904, 997, 1023, 1038], kind: 'interior', open: { hinge: 'x1', dir: 1 } },
  { id: 'door-loggia', r: [1446, 1467, 171, 321], kind: 'interior', open: { hinge: 'z0', dir: -1 } },
];

// Floor outline of the flat as a set of rectangles (px).
export const FLOOR = [
  [49, 1616, 116, 862],
  [181, 1616, 862, 967],
  [506, 1616, 967, 1243],
];

// Spaces you can walk through in this milestone (open-plan zone).
export const ZONES = {
  living: [495, 965, 137, 945],
  kitchen: [68, 485, 137, 579],
  entry: [202, 495, 791, 947],
  hall: [974, 1118, 578, 836],
};

// Small electrical items. face = which wall face they sit on, given as
// { x|z: plan px of the face, along: plan px position along the wall, h: height m, n: outward normal }.
// Positions are invented (standard heights); see docs/INVENTED.md.
export const FIXTURES = [
  // living, left wall (kitchen-living wall, face at x=495, facing +X)
  { type: 'socket2', x: 495, y: 650, h: 0.30, n: [1, 0] },
  { type: 'socket2', x: 495, y: 760, h: 0.30, n: [1, 0] },
  // living, right wall (face x=965, facing -X): TV wall
  // TV point behind the TV (left wall), following the GreenLine layout
  { type: 'socket2', x: 495, y: 567, h: 0.30, n: [1, 0] },
  { type: 'socket1', x: 495, y: 567, h: 1.10, n: [1, 0] },
  { type: 'tv', x: 495, y: 567, h: 1.10, n: [1, 0], dx: 0.12 },
  { type: 'socket2', x: 965, y: 380, h: 0.30, n: [-1, 0] },
  { type: 'socket2', x: 965, y: 230, h: 0.30, n: [-1, 0] },
  // facade wall in living, beside window (face z=137, facing +Z)
  { type: 'socket1', x: 560, y: 137, h: 0.30, n: [0, 1] },
  { type: 'socket1', x: 930, y: 137, h: 0.30, n: [0, 1] },
  // switches at the openings
  { type: 'switch2', x: 495, y: 770, h: 0.90, n: [1, 0] },
  { type: 'switch1', x: 965, y: 670, h: 0.90, n: [-1, 0] },
  { type: 'switch1', x: 485, y: 470, h: 0.90, n: [-1, 0] },
  // kitchen: worktop sockets on the left exterior wall (face x=68, facing +X)
  { type: 'socket2', x: 68, y: 260, h: 1.10, n: [1, 0] },
  { type: 'socket2', x: 68, y: 420, h: 1.10, n: [1, 0] },
  { type: 'socket1', x: 68, y: 520, h: 0.30, n: [1, 0] },
  // entry
  { type: 'intercom', x: 202, y: 900, h: 1.50, n: [1, 0] },
  { type: 'panel', x: 202, y: 820, h: 1.70, n: [1, 0] },
  { type: 'switch1', x: 378, y: 947, h: 0.90, n: [0, -1], dx: 0.15 },
];

// Ceiling light cable outlets (px).
export const CEILING_CABLES = [
  [730, 400], [730, 700], // living: two points along the long axis
  [276, 330],             // kitchen
  [348, 868],             // entry
  [1046, 707],            // hall
];
