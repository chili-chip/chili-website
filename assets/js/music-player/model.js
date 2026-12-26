// The player in 3D, for product-page/stage.js. The model is static/models/music-player.glb, with the parts
// shell_front, shell_back, display, screen, board, battery, clip, screw_1, screw_2, wheel, hold and key_*.
const poses = {
  hero: { x: 0.12, y: -0.52, z: 0.09, fit: [50, 72] },
  use: { x: 0, y: -0.12, z: 0, fit: [46, 70] },
  full: { x: 0.04, y: -0.3, z: 0, fit: [42, 62] },
  jack: { x: 0.95, y: 0.42, z: 0, fit: [54, 64] },
  clip: { x: 0.1, y: 2.55, z: 0.06, fit: [52, 74] },
  usb: { x: -0.7, y: -0.38, z: 0, fit: [54, 66] },
  sync: { x: 0.02, y: 0.3, z: -0.04, fit: [46, 70] },
  inside: { x: 0.24, y: -0.98, z: 0, fit: [140, 98], open: 1 },
  colour: { x: 0.12, y: 0.55, z: -0.08, fit: [52, 74] },
};

const open = { shell_front: 52, display: 25, screen: 25, wheel: 5, board: 5, battery: -14, hold: -33, shell_back: -33, screw_1: -44, screw_2: -44, clip: -54 };

const colours = {
  chili: { shell: '#ff3030', keys: '#140407', glyph: '#f4f1ea', glyph_play: '#ff3030', mark: '#140407' },
  leaf: { shell: '#2eac00', keys: '#07080c', glyph: '#f4f1ea', glyph_play: '#6fe33a', mark: '#07080c' },
  ink: { shell: '#262c38', keys: '#ff3030', glyph: '#140407', glyph_play: '#140407', mark: '#ff3030' },
  bone: { shell: '#e9e4d8', keys: '#ff3030', glyph: '#140407', glyph_play: '#140407', mark: '#4c0710' },
};

export const player3d = {
  poses,
  open,
  colours,
  key: /^key_[a-z]+$/,
  controls: { wheel: 'wheel' },
  slides: { hold: 2 },
};
