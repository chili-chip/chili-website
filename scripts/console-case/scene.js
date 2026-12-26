// Copy of the console case design (the Slab), from the casing work in the project files (console/casing/model/scene.js).
// Units: mm. x right, y up, z towards the viewer. Board: 50 x 83.9 mm, front face at z = 0. export.mjs turns it into the page model.
import * as THREE from 'three';

export const BOARD = { w: 50, h: 83.9, t: 1.6 };
export const P = (cx, cy) => [cx - 25, 41.95 - cy];

// Button centres from the buttons module model, converted to board coordinates.
export const BTN = {
  dpad: P(12.75, 65.1),
  a: P(44.5, 67.6), b: P(31.3, 72.0), x: P(31.3, 56.5), y: P(44.5, 52.1),
  start: P(21, 46.1), select: P(29, 46.1),
};
export const SCREEN = { c: P(25, 23), panel: [33.8, 34], active: [27, 27], window: [29.5, 29.5] };
// Experiment: 2.0" 320 x 240 IPS TFT turned landscape (ST7789 class), active 40.8 x 30.6 mm.
export const BIG_SCREEN = { c: P(25, 23), // centred on the display module (board y 8.95-37.05), clear of the antenna keep-out (y 0-5.2)
  panel: [47.8, 34.6], active: [40.8, 30.6], window: [42.8, 32.6] };
export const USB_X = P(18.3, 0)[0]; // all-in-one board (chilichip-console-hardware PR #17): 1 mm left of v4, clear of the antenna keep-out
export const LED = P(6.0, 2.0); // D1 charge LED, front, top-left corner above the panel: light hole in the shell

export const COL = {
  chili: 0xff3030, shade: 0xe42020, leaf: 0x2eac00, ink: 0x140407,
  graphite: 0x2a2627, bone: 0xece6dc, cream: 0xf3eee6, sand: 0xd9cbb5,
  pcb: 0x2f3524, module: 0x8fae7a, gold: 0xd9b24a, smoke: 0x1d1a1b,
};

// ---------- 2D helpers ----------
function rrectPath(path, w, h, r, cut = 0, cx = 0, cy = 0) {
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  if (cut > 0) { path.lineTo(x1, y1 - cut); path.lineTo(x1 - cut, y1); }
  else { path.lineTo(x1, y1 - r); path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false); }
  path.lineTo(x0 + r, y1);
  path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r);
  path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
export function rrect(w, h, r, cut = 0) { return rrectPath(new THREE.Shape(), w, h, r, cut); }
function circleHole(x, y, r) { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; }
function rectHole(x, y, w, h, r) {
  // clockwise for holes
  const p = new THREE.Path();
  const x0 = x - w / 2, y0 = y - h / 2, x1 = x + w / 2, y1 = y + h / 2;
  p.moveTo(x0 + r, y0);
  p.absarc(x0 + r, y0 + r, r, -Math.PI / 2, -Math.PI, true);
  p.lineTo(x0, y1 - r);
  p.absarc(x0 + r, y1 - r, r, Math.PI, Math.PI / 2, true);
  p.lineTo(x1 - r, y1);
  p.absarc(x1 - r, y1 - r, r, Math.PI / 2, 0, true);
  p.lineTo(x1, y0 + r);
  p.absarc(x1 - r, y0 + r, r, 0, -Math.PI / 2, true);
  p.closePath();
  return p;
}
function crossShape(cx, cy, span, arm, r = 0.8, asHole = false) {
  const s = span / 2, a = arm / 2;
  const pts = [[a, s], [a, a], [s, a], [s, -a], [a, -a], [a, -s], [-a, -s], [-a, -a], [-s, -a], [-s, a], [-a, a], [-a, s]];
  const p = asHole ? new THREE.Path() : new THREE.Shape();
  const seq = asHole ? pts : [...pts].reverse();
  seq.forEach(([x, y], i) => (i ? p.lineTo(cx + x, cy + y) : p.moveTo(cx + x, cy + y)));
  p.closePath();
  return p;
}

export function extrude(shape, depth, bevel = 0, segs = 4, bevelT = bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth, 0.01), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevelT,
    bevelSegments: Math.min(segs, 3), curveSegments: 12, // fewer than the renders (48, 4-5) for a light web model
  });
  g.computeVertexNormals();
  return g;
}

// ---------- materials ----------
const matCache = {};
export function plastic(color, rough = 0.55, opts = {}) {
  const k = color + ':' + rough + JSON.stringify(opts);
  if (!matCache[k]) matCache[k] = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: opts.clearcoat ?? 0.15, clearcoatRoughness: 0.6, ...opts });
  return matCache[k];
}
export const metal = (color, rough = 0.35) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1 });

// ---------- screen texture (a small pixel-art game) ----------
let screenTex = null;
export function screenTexture() {
  if (screenTex) return screenTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  px(0, 0, 128, 128, '#1b1c33');
  // stars
  [[10, 12], [40, 6], [70, 18], [100, 9], [118, 30], [24, 34], [86, 40], [56, 30]].forEach(([x, y]) => px(x, y, 1, 1, '#f4f4f4'));
  // moon
  px(96, 14, 12, 12, '#ffcd75'); px(100, 12, 4, 16, '#ffcd75'); px(94, 18, 16, 4, '#ffcd75'); px(101, 15, 5, 5, '#1b1c33');
  // hills
  g.fillStyle = '#29366f';
  g.beginPath(); g.moveTo(0, 90); g.lineTo(30, 66); g.lineTo(56, 88); g.lineTo(84, 60); g.lineTo(128, 92); g.lineTo(128, 128); g.lineTo(0, 128); g.fill();
  // ground tiles
  for (let x = 0; x < 128; x += 8) { px(x, 104, 8, 24, '#a7f070'); px(x, 108, 8, 20, '#38b764'); px(x + 2, 112, 2, 2, '#257179'); px(x + 5, 120, 2, 2, '#257179'); }
  // platform
  for (let x = 72; x < 112; x += 8) { px(x, 76, 8, 6, '#ef7d57'); px(x + 1, 77, 6, 1, '#ffcd75'); }
  // coins
  [[80, 64], [92, 64], [104, 64], [36, 88]].forEach(([x, y]) => { px(x, y, 4, 6, '#ffcd75'); px(x + 1, y + 1, 1, 4, '#ffffff'); });
  // chili hero (red pepper with green stem)
  const hx = 30, hy = 82;
  px(hx + 4, hy - 4, 2, 4, '#38b764'); px(hx + 6, hy - 6, 3, 2, '#38b764');
  px(hx + 1, hy, 10, 10, '#ff3030'); px(hx, hy + 2, 12, 8, '#ff3030'); px(hx + 2, hy + 10, 8, 4, '#e42020'); px(hx + 4, hy + 14, 4, 4, '#e42020'); px(hx + 6, hy + 18, 2, 2, '#e42020');
  px(hx + 3, hy + 3, 2, 3, '#ffffff'); px(hx + 7, hy + 3, 2, 3, '#ffffff'); px(hx + 4, hy + 4, 1, 2, '#140407'); px(hx + 8, hy + 4, 1, 2, '#140407');
  px(hx + 2, hy + 1, 2, 1, '#ff9a9a');
  // HUD
  for (let i = 0; i < 3; i++) { px(4 + i * 9, 4, 3, 2, '#ff3030'); px(7 + i * 9, 4, 3, 2, '#ff3030'); px(4 + i * 9, 6, 6, 2, '#ff3030'); px(5 + i * 9, 8, 4, 1, '#ff3030'); px(6 + i * 9, 9, 2, 1, '#ff3030'); }
  g.fillStyle = '#f4f4f4'; g.font = 'bold 9px monospace'; g.fillText('x07', 100, 120);
  screenTex = new THREE.CanvasTexture(c);
  screenTex.magFilter = THREE.NearestFilter; screenTex.minFilter = THREE.NearestFilter;
  screenTex.colorSpace = THREE.SRGBColorSpace;
  return screenTex;
}

let wideTex = null;
function wideScreenTexture() {
  if (wideTex) return wideTex;
  const src = screenTexture().image;
  const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  // the 128 x 128 game drawn 2x wide-cropped to fill 320 x 240: sky and ground extend to the sides
  g.drawImage(src, 0, 0, 128, 128, -48, -16, 416, 272);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  wideTex = t; return t;
}

// Show a picture on both screens: (sx, sy, sw, sh) is a 4:3 region of img, e.g. one frame of a sprite sheet.
// The square 128 x 128 screen gets the centre square of that region.
export function setScreen(img, sx = 0, sy = 0, sw = img.width, sh = img.height) {
  const w = wideScreenTexture(), g = w.image.getContext('2d');
  g.imageSmoothingEnabled = false; g.drawImage(img, sx, sy, sw, sh, 0, 0, 320, 240); w.needsUpdate = true;
  const q = screenTexture(), h = q.image.getContext('2d');
  h.imageSmoothingEnabled = false; h.drawImage(img, sx + (sw - sh) / 2, sy, sh, sh, 0, 0, 128, 128); q.needsUpdate = true;
}

function labelTexture(text, color, sub = '') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color; g.textBaseline = 'middle';
  // tiny chili glyph
  g.fillRect(8, 40, 40, 40); g.fillRect(16, 80, 24, 16); g.fillRect(24, 96, 10, 12); g.fillRect(22, 24, 8, 16); g.fillRect(30, 20, 14, 8);
  g.font = '800 64px Syne, "Arial Black", "DejaVu Sans", sans-serif';
  g.fillText(text, 62, 62);
  if (sub) { g.font = '600 26px "IBM Plex Mono", monospace'; g.fillText(sub, 66, 110); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function decal(tex, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, depthWrite: false }));
  return m;
}

// ---------- shared front parts ----------
function screenParts(z, glassColor = 0x050505, S = SCREEN) {
  const grp = new THREE.Group();
  const [sx, sy] = S.c;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(S.panel[0], S.panel[1], 1.4), new THREE.MeshPhysicalMaterial({ color: glassColor, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }));
  glass.position.set(sx, sy, z - 0.7);
  const act = new THREE.Mesh(new THREE.PlaneGeometry(S.active[0], S.active[1]), new THREE.MeshBasicMaterial({ map: S === SCREEN ? screenTexture() : wideScreenTexture(), toneMapped: false }));
  act.position.set(sx, sy, z + 0.02); act.userData.screen = S.active;
  grp.add(glass, act);
  return grp;
}

function buttonCaps(zBase, rise, style) {
  // style: { face, dpad, pill, faceLabels }
  const grp = new THREE.Group();
  const h = rise + 2.0; // cap height, 2 mm below the face
  const faceGeo = extrude(new THREE.Shape().absarc(0, 0, 3.9, 0, Math.PI * 2), h - 0.8, 0.6, 5);
  for (const k of ['a', 'b', 'x', 'y']) {
    const m = new THREE.Mesh(faceGeo, plastic(style.face[k] ?? style.face.all, 0.35, { clearcoat: 0.6 }));
    m.position.set(...BTN[k], zBase - 2.0 + 0.6);
    m.castShadow = true; grp.add(m);
  }
  const d = new THREE.Mesh(extrude(crossShape(0, 0, 19.4, 6.2), h - 0.8, 0.6, 5), plastic(style.dpad, 0.45, { clearcoat: 0.4 }));
  d.position.set(...BTN.dpad, zBase - 2.0 + 0.6); d.castShadow = true; grp.add(d);
  // d-pad centre dimple
  const dim = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.2, 32), plastic(style.dpad, 0.8));
  dim.rotation.x = Math.PI / 2; dim.position.set(...BTN.dpad, zBase - 2 + h + 0.55); grp.add(dim);
  const pillGeo = extrude(rrect(5.4, 2.4, 1.2), h - 1.2, 0.4, 4);
  for (const k of ['start', 'select']) {
    const m = new THREE.Mesh(pillGeo, plastic(style.pill, 0.6));
    m.position.set(...BTN[k], zBase - 2.0 + 0.4); m.rotation.z = 0.35; m.castShadow = true; grp.add(m);
  }
  return grp;
}

function faceHoles(gap = 0.45, extra = 0) {
  const g = gap + extra;
  return [
    circleHole(...BTN.a, 3.9 + 0.6 + g), circleHole(...BTN.b, 3.9 + 0.6 + g), circleHole(...BTN.x, 3.9 + 0.6 + g), circleHole(...BTN.y, 3.9 + 0.6 + g),
    crossShape(...BTN.dpad, 19.4 + 1.2 + 2 * g, 6.2 + 1.2 + 2 * g, 0, true),
    ...['start', 'select'].map(k => { const p = new THREE.Path(); const [x, y] = BTN[k]; const w = 5.4 + 0.8 + 2 * g, hh = 2.4 + 0.8 + 2 * g;
      // rotated pill as polygon
      const pts = []; const r = hh / 2; const a = 0.35;
      for (let i = 0; i <= 16; i++) { const t = -Math.PI / 2 + Math.PI * i / 16; pts.push([w / 2 - r + r * Math.cos(t), r * Math.sin(t)]); }
      for (let i = 0; i <= 16; i++) { const t = Math.PI / 2 + Math.PI * i / 16; pts.push([-w / 2 + r + r * Math.cos(t), r * Math.sin(t)]); }
      pts.reverse().forEach(([px, py], i) => { const X = x + px * Math.cos(a) - py * Math.sin(a), Y = y + px * Math.sin(a) + py * Math.cos(a); i ? p.lineTo(X, Y) : p.moveTo(X, Y); });
      p.closePath(); return p; }),
  ];
}
function screenHole(w = 29.5, h = 29.5, r = 1.2, c = SCREEN.c) { return rectHole(...c, w, h, r); }

function usbPort(x, y, z, len = 3, w = 9.4, h = 3.4) {
  // dark port opening flush with a top surface at height y
  const m = new THREE.Mesh(extrude(rrect(w, h, h / 2 - 0.05), len), new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.9 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y - len + 0.03, z);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.05, 0.7), metal(0xb8b8b8));
  tongue.position.set(x, y + 0.05, z);
  const g = new THREE.Group(); g.add(m, tongue); return g;
}
function grille(cx, cy, z, cols, rows, pitch, r, color = 0x0d0b0b) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(r, r, 0.3, 20);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const m = new THREE.Mesh(geo, mat); m.rotation.x = Math.PI / 2;
    m.position.set(cx + (i - (cols - 1) / 2) * pitch + (j % 2 ? pitch / 2 : 0), cy + (j - (rows - 1) / 2) * pitch * 0.87, z);
    if (Math.abs(i - (cols - 1) / 2 + (j % 2 ? 0.5 : 0)) <= (cols - 1) / 2) g.add(m);
  }
  return g;
}
function screwHead(x, y, z, flip = false, nylon = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.6, 32), nylon ? plastic(0x1a1718, 0.5) : metal(0x9a9a9e, 0.4));
  m.rotation.x = Math.PI / 2; m.position.set(x, y, z);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 0.5), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  slot.position.set(x, y, z + (flip ? -0.2 : 0.2));
  const s2 = slot.clone(); s2.rotation.z = Math.PI / 2;
  // M2 shaft into the boss
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 6, 16), metal(0x9a9a9e, 0.4));
  shaft.rotation.x = Math.PI / 2; shaft.position.set(x, y, z + (flip ? 3.3 : -3.3));
  const g = new THREE.Group(); g.add(m, slot, s2, shaft); return g;
}

// ---------- the bare board (for the sandwich option and exploded views) ----------
function boardTexture(kind) {
  const c = document.createElement('canvas'); c.width = 500; c.height = 839;
  const g = c.getContext('2d'); const S = 10;
  g.fillStyle = '#2f3524'; g.fillRect(0, 0, 500, 839);
  g.strokeStyle = '#3e4630'; g.lineWidth = 4;
  for (let i = 0; i < 26; i++) { g.beginPath(); const x = 40 + i * 16; g.moveTo(x, 420); g.lineTo(x, 470 + (i % 5) * 20); g.lineTo(x + 60, 520 + (i % 5) * 20); g.stroke(); }
  if (kind === 'front') {
    g.fillStyle = '#e8e8e8'; g.font = 'bold 26px sans-serif'; g.save(); g.translate(470, 60); g.rotate(Math.PI / 2); g.fillText('chilichip', 0, 0); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function buttonsModuleTexture() {
  const c = document.createElement('canvas'); c.width = 500; c.height = 396;
  const g = c.getContext('2d'); const S = 10;
  g.fillStyle = '#8fae7a'; g.fillRect(0, 0, 500, 396);
  const toPx = ([x, y]) => [(x + 25) * S, (41.95 - y - 42.5) * S];
  g.fillStyle = '#e6d34a';
  for (const k of ['a', 'b', 'x', 'y']) { const [x, y] = toPx(BTN[k]); g.beginPath(); g.arc(x, y, 42, 0, 7); g.fill(); }
  const [dx, dy] = toPx(BTN.dpad);
  for (const [ox, oy] of [[0, -80], [0, 80], [-80, 0], [80, 0]]) { g.beginPath(); g.arc(dx + ox, dy + oy, 29, 0, 7); g.fill(); }
  for (const k of ['start', 'select']) { const [x, y] = toPx(BTN[k]); g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); }
  g.fillStyle = '#d9b24a';
  for (const xs of [21.4, 46.8, 72.2, 97.6, 402.4, 427.8, 453.2, 478.6]) { g.fillRect(xs - 8, 0, 16, 14); g.fillRect(xs - 8, 382, 16, 14); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const BAT_T = 5; // LiPo 502540: 5 x 25 x 40 mm, same footprint as the old 8 mm LP802540
export function bareBoard({ withPanel = true } = {}) {
  const grp = new THREE.Group();
  const front = new THREE.MeshStandardMaterial({ map: boardTexture('front'), roughness: 0.6 });
  const side = new THREE.MeshStandardMaterial({ color: 0x272b1f, roughness: 0.7 });
  const pcb = new THREE.Mesh(extrude(rrect(BOARD.w, BOARD.h, 2.5), BOARD.t), [front, side]);
  // map UVs of caps to 0..1
  remapPlanarUV(pcb.geometry, BOARD.w, BOARD.h);
  pcb.position.z = -BOARD.t; grp.add(pcb);
  // buttons module (50 x 39.6), top edge at board y 42.5
  const bm = new THREE.Mesh(extrude(rrect(50, 39.6, 0.3), 1.6), [new THREE.MeshStandardMaterial({ map: buttonsModuleTexture(), roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0x7d9a69 })]);
  remapPlanarUV(bm.geometry, 50, 39.6);
  bm.position.set(0, 41.95 - 42.5 - 19.8, 0); grp.add(bm);
  // display module 28 x 22 x 3.6 under the panel
  const dm = new THREE.Mesh(new THREE.BoxGeometry(28, 22, 1.6), new THREE.MeshStandardMaterial({ color: 0x8fae7a, roughness: 0.5 }));
  dm.position.set(SCREEN.c[0] - 4, SCREEN.c[1] + 2, 0.8); grp.add(dm);
  const conn = new THREE.Mesh(new THREE.BoxGeometry(18, 4, 2), new THREE.MeshStandardMaterial({ color: 0x6b4a20, roughness: 0.6 }));
  conn.position.set(SCREEN.c[0] - 4, SCREEN.c[1] - 6, 2.6); grp.add(conn);
  if (withPanel) grp.add(screenParts(5.4, 0x0a0a0a));
  // back: RP2350-Plus, battery, modules
  const rp = new THREE.Mesh(new THREE.BoxGeometry(23, 54, 1.2), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 }));
  rp.position.set(USB_X, 41.95 - 27 - 1, -BOARD.t - 0.6); grp.add(rp);
  grp.add(usbPort(USB_X, 41.95 + 0.6, -BOARD.t - 1.2 - 1.7, 7.5, 8.9, 3.2));
  const bat = new THREE.Mesh(extrude(rrect(40, 25, 2), BAT_T, 0.6, 3), new THREE.MeshStandardMaterial({ color: 0xc9cbcf, roughness: 0.35, metalness: 0.6 }));
  bat.position.set(P(21.8, 70.7)[0], P(21.8, 70.7)[1], -BOARD.t - BAT_T - 0.6); grp.add(bat);
  for (const [cx, cy, w, h, col] of [[41.7, 7.9, 16.5, 14.5, 0x1e2a44], [42.7, 39.8, 11.5, 17.5, 0x8fae7a], [47.7 - 8, 57, 16.4, 14.8, 0x8fae7a]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.4), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
    m.position.set(...P(cx, cy), -BOARD.t - 1.2); grp.add(m);
  }
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return grp;
}
function remapPlanarUV(geo, w, h) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  uv.needsUpdate = true;
}



// Keyring tunnel, inside the outline: one hole in the back face and one in the bottom edge meet
// inside the shell, leaving a bar of shell between them. Sits at the bottom-right (front view),
// in the free strip right of the battery. A steel split ring is shown threaded through it.
export const KEY = { x: 21, r: 4.5, hole: 1.8 };
function keyTunnel(yBottom, zBack, opts = {}) {
  const g = new THREE.Group();
  const r = opts.r ?? KEY.r, x = KEY.x;
  const dark = new THREE.MeshStandardMaterial({ color: 0x0a0808, roughness: 1 });
  const disc = new THREE.CylinderGeometry(KEY.hole, KEY.hole, 0.6, 32);
  const back = new THREE.Mesh(disc, dark); back.rotation.x = Math.PI / 2; back.position.set(x, yBottom + r, zBack + 0.25 - (opts.backInset ?? 0));
  const bot = new THREE.Mesh(disc, dark); bot.position.set(x, yBottom + 0.25 - (opts.botInset ?? 0), zBack + r);
  g.add(back, bot);
  if (opts.ring !== false) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.6, 16, 96), metal(0xcfcfd4, 0.25));
    ring.rotation.y = Math.PI / 2; ring.position.set(x, yBottom, zBack); ring.castShadow = true; g.add(ring);
  }
  return g;
}

// ---------- keyring options (all inside the outline) ----------
// Each option draws its openings and returns K: bar = the point the ring bears on, n = the ring's plane normal,
// out = the direction the ring leaves the shell (for the close-up ring). Console coords, mm.
export const KEY_OPTIONS = ['tunnel', 'corner', 'eyelet', 'arch', 'pocket', 'screw'];
export const KEY_SCREW = 5.5; // bottom-right screw boss centre from the right and bottom edges (2026-12-10: ring wraps round it)
const ZK = -4.8; // middle of the back half, where the tunnels run
const EYE = 3.8; // eyelet centre from the right and bottom edges: 2.2 mm hole radius + 1.6 mm wall
function keyOption(kind, d) {
  const { W, yB, xR, BACK } = d; const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x050303, roughness: 1 });
  const disc = (r, sx = 1, sy = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), dark); m.scale.set(sx, sy, 1); return m; };
  let K;
  if (kind === 'tunnel') {
    // A: hole in the back face + hole in the bottom edge, meeting inside (bottom right)
    const r = 4.5, x = 21;
    const b1 = disc(1.8); b1.rotation.y = Math.PI; b1.position.set(x, yB + r, BACK - 0.02);
    const b2 = disc(1.8); b2.rotation.x = Math.PI / 2; b2.position.set(x, yB - 0.02, BACK + r);
    g.add(b1, b2); K = { bar: new THREE.Vector3(x, yB + 1.2, BACK + 1.2), n: new THREE.Vector3(1, 0, 0), out: new THREE.Vector3(0, -1, -1).normalize(), R: 6 };
  } else if (kind === 'corner') {
    // B: 3.2 mm channel straight across the bottom-right corner, right side to bottom edge
    const R = 3, C = new THREE.Vector2(W / 2 - R, yB + R), dv = new THREE.Vector2(Math.SQRT1_2, -Math.SQRT1_2);
    const Q = C.clone().addScaledVector(dv, -1.8), k = Math.SQRT2;
    const s1 = disc(1.6, 1, k); s1.rotation.y = Math.PI / 2; s1.position.set(W / 2 + 0.02, Q.y + (W / 2 - Q.x), ZK);
    const s2 = disc(1.6, k, 1); s2.rotation.x = Math.PI / 2; s2.position.set(Q.x - (Q.y - yB), yB - 0.02, ZK);
    g.add(s1, s2);
    const bar = Q.clone().addScaledVector(dv, 1.6);
    K = { bar: new THREE.Vector3(bar.x, bar.y, ZK), n: new THREE.Vector3(0, 0, 1), out: new THREE.Vector3(dv.x, dv.y, 0), R: 7 };
  } else if (kind === 'eyelet') {
    // C: 4.4 mm hole straight through, front to back, tight in the bottom-right corner (1.6 mm wall to both edges), with a dark insert
    const x = W / 2 - EYE, y = yB + EYE;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, d.FRONT - BACK, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x140b0b, roughness: 0.7, side: THREE.DoubleSide }));
    tube.rotation.x = Math.PI / 2; tube.position.set(x, y, (d.FRONT + BACK) / 2);
    const lip = (z, flip) => { const m = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.0, 48), new THREE.MeshStandardMaterial({ color: 0x140b0b, roughness: 0.45 })); m.position.set(x, y, z); if (flip) m.rotation.y = Math.PI; return m; };
    g.add(tube, lip(d.FRONT + 0.02), lip(BACK - 0.02, true));
    const u = new THREE.Vector3(x, y + 4, 0).normalize(); // away from the centre of mass
    // The hole is as long as the shell is thick, so the ring must be big enough for its arc to stay inside it:
    // the wire (0.6 mm) touches the hole's outer edge at both faces and dips by the sagitta in the middle.
    const R = 12, half = (d.FRONT - BACK) / 2, sag = R - Math.sqrt(R * R - half * half), edge = 2.2 - 0.6 - 0.1; // 0.1 mm clearance
    const off = edge - sag; // lowest point of the ring's centreline, from the hole axis towards the corner
    if (off < -edge) throw new Error('keyring too small for the eyelet');
    K = { bar: new THREE.Vector3(x + u.x * off, y + u.y * off, (d.FRONT + BACK) / 2), n: new THREE.Vector3(0, 0, 1).cross(u).normalize(), out: u, R, inset: 0 };
    K.holes = [[x, y, 2.2]];
  } else if (kind === 'screw') {
    // F (Kacper, 2026-12-10): the ring wraps round the bottom-right screw boss. A 2 mm channel at the seam runs
    // round the outside of the boss, opening in the right side (above the boss) and the bottom edge (left of it).
    // The ring bears on the boss, which has the steel screw inside it, so the pull goes into the screw.
    const bx = W / 2 - KEY_SCREW, by = yB + KEY_SCREW, rb = 2.6, z = -1.0;
    const sl = (w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), dark);
    const s1 = sl(4.2, 2.2); s1.rotation.y = Math.PI / 2; s1.position.set(W / 2 + 0.02, by + rb + 1.6, z); // right side
    const s2 = sl(4.2, 2.2); s2.rotation.x = Math.PI / 2; s2.position.set(bx - rb - 1.6, yB - 0.02, z); // bottom edge
    g.add(s1, s2);
    const dv = new THREE.Vector3(1, -1, 0).normalize();
    K = { bar: new THREE.Vector3(bx - dv.x * rb, by - dv.y * rb, z), n: new THREE.Vector3(0, 0, 1), out: dv, R: 8, inset: 0.6, boss: [bx, by] };
  } else if (kind === 'arch') {
    // D: two holes in the bottom edge, 10 mm apart, joined by an arch inside: the console hangs straight
    for (const x of [-5, 5]) { const m = disc(1.8); m.rotation.x = Math.PI / 2; m.position.set(x, yB - 0.02, ZK); g.add(m); }
    K = { bar: new THREE.Vector3(0, yB + 3.6, ZK), n: new THREE.Vector3(0, 0, 1), out: new THREE.Vector3(0, -1, 0), R: 7 };
  } else if (kind === 'pocket') {
    // E: a 12 x 4.4 mm pocket in the bottom edge with a moulded 2 mm pin across it (camera strap style)
    const pocket = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), dark); pocket.rotation.x = Math.PI / 2; pocket.position.set(0, yB - 0.02, ZK);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 12, 24), plastic(d.back, 0.6)); pin.rotation.z = Math.PI / 2; pin.position.set(0, yB + 0.3, ZK);
    g.add(pocket, pin);
    K = { bar: new THREE.Vector3(0, yB + 0.3, ZK), n: new THREE.Vector3(1, 0, 0), out: new THREE.Vector3(0, -1, 0), R: 6 };
  }
  return { group: g, K };
}
export function keyRing(K) {
  const R = K.R;
  const g = new THREE.Group();
  // a split ring: two 0.6 mm coils side by side, centred on the ring's plane
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.6, 16, 128), metal(0xcfcfd4, 0.25));
  const ring2 = ring.clone(); ring.position.z = -0.32; ring2.position.z = 0.32; g.add(ring, ring2);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), K.n);
  // centre: from the bar, outwards, in the ring's plane
  const o = K.out.clone().addScaledVector(K.n, -K.out.dot(K.n)).normalize();
  g.position.copy(K.bar).addScaledVector(o, R - (K.inset ?? 0.6));
  return g;
}

// ---------- the concepts ----------
// Shared stack: front face at z = FRONT, back face at z = BACK.
const FRONT = 7.2, BACK = -8.6; // 5 mm battery (502540) behind the 1.6 mm board, then the back wall

// A. Slab: tight two-part shell, square-ish corners, the brand's one cut corner,
// an 8 mm chin below the board, and the keyring tunnel at the bottom-back edge.
function slab(o = {}) {
  const W = 54, H = 96, CY = 44 - H / 2, R = 3, CUT = 3, b = 0.9; // 2026-12-26 (Kacper): 3 mm cut, was 7, so the board corner stays inside
  const front = o.front ?? COL.chili, back = o.back ?? COL.ink;
  const grp = new THREE.Group(); const parts = {};
  const split = -1.0; // seam just behind the board
  const outline = (inset, r, cut) => rrectPath(new THREE.Shape(), W - 2 * inset, H - 2 * inset, r, cut, 0, CY);
  const bShape = outline(b, R - b, CUT - b * 0.6);
  const keyKind = o.key ?? 'screw'; // 2026-12-10 (Kacper): ring wraps round the bottom-right screw; was eyelet (2026-11-27)
  const eyelet = keyKind === 'eyelet' ? new THREE.Path().absarc(W / 2 - EYE, CY - H / 2 + EYE, 2.2 + 0.05, 0, Math.PI * 2, true) : null;
  if (eyelet) bShape.holes.push(eyelet);
  const backBody = new THREE.Mesh(extrude(bShape, (split - BACK) - 2 * b, b, 4), plastic(back, 0.6));
  backBody.position.z = BACK + b;
  const fShape = outline(b, R - b, CUT - b * 0.6);
  const S = (o.bigScreen ?? true) ? BIG_SCREEN : SCREEN; // the 2.0 inch 320 x 240 screen is the chosen one
  fShape.holes.push(...faceHoles(0.45, b), screenHole(S.window[0] + 2 * b, S.window[1] + 2 * b, 1.2 + b, S.c));
  fShape.holes.push(new THREE.Path().absarc(LED[0], LED[1], 0.8, 0, Math.PI * 2, true)); // 1.6 mm light hole for the charge LED
  if (eyelet) fShape.holes.push(new THREE.Path().absarc(W / 2 - EYE, CY - H / 2 + EYE, 2.25, 0, Math.PI * 2, true));
  const frontBody = new THREE.Mesh(extrude(fShape, (FRONT - split) - 2 * b - 0.3, b, 4), plastic(front, 0.5));
  frontBody.position.z = split + b + 0.3;
  // inner floor behind the face holes (so the holes read as recesses)
  const fl = outline(2, 1, CUT - 2);
  const floor = new THREE.Mesh(extrude(fl, 0.4), plastic(0x140b0b, 0.9));
  floor.position.z = FRONT - 3.6;
  parts.back = new THREE.Group(); parts.back.add(backBody);
  parts.front = new THREE.Group(); parts.front.add(frontBody, floor, screenParts(FRONT - 1.6, 0x050505, S), buttonCaps(FRONT, 1.6, { face: { all: o.btn ?? COL.ink }, dpad: o.btn ?? COL.ink, pill: o.pill ?? COL.ink }));
  // light pipe in the LED hole: frosted, flush with the face, faint red as when charging
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, FRONT - 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xffd6d0, roughness: 0.35, emissive: 0xff2a1a, emissiveIntensity: o.charging === false ? 0 : 0.6 }));
  pipe.rotation.x = Math.PI / 2; pipe.position.set(LED[0], LED[1], (FRONT - 0.05 + 0.3) / 2); parts.front.add(pipe);
  // wordmark on the chin; the brand puts text on red in near black
  const lbl = decal(labelTexture('chilichip', o.ink ?? '#140407'), 16, 4); lbl.position.set(-4, CY - H / 2 + 5, FRONT + 0.02);
  parts.front.add(lbl);
  // keyring: one of KEY_OPTIONS (default the tunnel). The ring is drawn only when asked (o.ring); scenes add their own.
  const ko = keyOption(keyKind, { W, yB: CY - H / 2, BACK, FRONT, back });
  parts.back.add(ko.group);
  if (o.ring) grp.add(keyRing(ko.K));
  grp.userData.key = ko.K;
  // back details: speaker grille, screws, label
  const bz = BACK - 0.02;
  // 2026-12-11 (Kacper): 3 screws: top-left, bottom-left, bottom-right (the keyring boss). No screw in the cut top-right
  // corner, which is also the antenna corner: a reusable plastic latch holds it (inside, not modelled), no metal near the RM2.
  const yb = CY - H / 2;
  // sound holes in the bottom edge, under the speaker that stands on its edge in the chin
  for (const z of [-3.4, -5.6]) for (let i = -2; i <= 2; i++) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0x0d0b0b, roughness: 1 }));
    hole.position.set(i * 2.6 + (z < -4 ? 1.3 : 0), yb - 0.02, z); parts.back.add(hole);
  }
  const screws = [[-W / 2 + 4.5, 44 - 4.5], [-W / 2 + 4.5, yb + 4.5], [W / 2 - KEY_SCREW, yb + KEY_SCREW]];
  parts.screws = new THREE.Group();
  for (const [x, y, kind] of screws) parts.screws.add(screwHead(x, y, BACK - 0.25, true, kind === 'nylon'));
  const bl = decal(labelTexture('chilichip', '#ff3030', 'console'), 22, 5.5); bl.rotation.y = Math.PI; bl.position.set(0, 8, bz - 0.02); parts.back.add(bl);
  parts.back.add(usbPort(USB_X, 44, -4.0));
  grp.add(parts.back, parts.front, parts.screws);
  Object.assign(grp.userData, { parts, dims: [W, H, FRONT - BACK] });
  return grp;
}

export const CONCEPTS = { slab };

export function build(name, o = {}) {
  const g = CONCEPTS[name](o);
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

export function explode(g, amount = 1) {
  const p = g.userData.parts; if (!p) return;
  if (p.front) p.front.position.z += 18 * amount;
  if (p.back) p.back.position.z -= 18 * amount;
  if (p.bumper) p.bumper.position.z += 0;
}
