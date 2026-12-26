// The console in 3D, for product-page/stage.js. The model is static/models/console-case.glb
// (scripts/console-case/export.mjs), with the parts shell_front, screen, display, pads, board, battery,
// speaker, shell_back, screws and the keys key_up, key_down, key_left, key_right, key_a, key_b, key_x, key_y,
// key_start and key_select. Each electrical part on the board (U1, C3, ...) has its own distance in the GLB.
const poses = {
  hero: { x: 0.12, y: -0.45, z: 0.06, fit: [70, 110], lift: -6 },
  play: { x: 0.02, y: -0.08, z: 0, fit: [62, 104] },
  menu: { x: 0.02, y: 0.12, z: 0, fit: [58, 60], lift: -20 },
  sleep: { x: 0.1, y: -0.3, z: 0, fit: [62, 104] },
  inside: { x: 0.3, y: -0.95, z: 0, fit: [170, 150], open: 1, lift: 4 },
  back: { x: 0.12, y: 3.4, z: 0.05, fit: [100, 145], lift: -10 },
  full: { x: 0, y: 0, z: 0, fit: [58, 100] },
};

const open = {
  shell_front: 58,
  keys: 46,
  screen: 34,
  display: 34,
  pads: 22,
  board: 0,
  battery: -27,
  speaker: -40,
  shell_back: -50,
  screws: -64,
};

export const console3d = {
  poses,
  open,
  colours: {},
  key: /^key_(up|down|left|right|a|b|x|y|start|select)$/,
  controls: {},
};
