// The sequencer in 3D, for product-page/stage.js. The model is static/models/sequencer.glb, with the parts
// shell_front, shell_back, keypad, display, screen, board, battery, speaker, wheel, eyelet, eyelet_nut, ring, screw_1, screw_2,
// key_1 to key_16, key_play, key_write, key_track and key_shift.
const poses = {
  hero: { x: 0.1, y: -0.5, z: 0.08, fit: [60, 90], lift: -8 },
  steps: { x: 0, y: -0.1, z: 0, fit: [52, 72], hide: ['ring'] },
  notes: { x: 0.06, y: -0.62, z: 0, fit: [56, 74], hide: ['ring'] },
  sample: { x: 0, y: 0.16, z: 0, fit: [52, 72], hide: ['ring'] },
  tilt: { x: 0.05, y: 0, z: 0, fit: [58, 78], hide: ['ring'] },
  play: { x: 0.04, y: -0.38, z: 0, fit: [54, 72], hide: ['ring'] },
  full: { x: 0.04, y: -0.3, z: 0, fit: [50, 69], hide: ['ring'] },
  keys: { x: 0.16, y: 0.85, z: -0.12, fit: [66, 92], lift: -8 },
  inside: { x: 0.22, y: -0.98, z: 0, fit: [128, 104], open: 1, hide: ['ring'] },
  colour: { x: 0.1, y: 0.5, z: -0.06, fit: [60, 92], lift: -8 },
};

const open = {
  shell_front: 40,
  eyelet: 40,
  ring: 40,
  display: 12,
  screen: 12,
  keypad: 20,
  keys: 20,
  speaker: -6,
  wheel: 2,
  board: 2,
  battery: -18,
  shell_back: -34,
  eyelet_nut: -46,
  screw_1: -46,
  screw_2: -46,
};

const colours = {
  chili: { shell: '#ff3030', panel: '#140407', key: '#4a4446', fn: '#2a2627', label: '#f4f1ea', mark: '#f4f1ea' },
  leaf: { shell: '#2eac00', panel: '#07080c', key: '#444a46', fn: '#262c38', label: '#f4f1ea', mark: '#f4f1ea' },
  ink: { shell: '#262c38', panel: '#07080c', key: '#444855', fn: '#e42020', label: '#f4f1ea', mark: '#ff3030' },
  bone: { shell: '#e9e4d8', panel: '#262c38', key: '#565e6e', fn: '#ff3030', label: '#f4f1ea', mark: '#f4f1ea' },
};

export const sequencer3d = {
  poses,
  open,
  colours,
  key: /^key_(\d{1,2}|play|write|track|shift)$/,
  controls: { wheel: 'wheel' },
};
