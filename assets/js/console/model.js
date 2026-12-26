// The console in 3D, for product-page/stage.js. The model is static/models/console-case.glb
// (scripts/console-case/export.mjs), with the parts shell_front, screen, board, shell_back and the keys
// key_up, key_down, key_left, key_right, key_a, key_b, key_x, key_y, key_start and key_select.
const poses = {
  hero: { x: 0.12, y: -0.45, z: 0.06, fit: [70, 110], lift: -6 },
  play: { x: 0.02, y: -0.08, z: 0, fit: [62, 104] },
  menu: { x: 0.02, y: 0.12, z: 0, fit: [58, 60], lift: -20 },
  sleep: { x: 0.1, y: -0.3, z: 0, fit: [62, 104] },
  inside: { x: 0.2, y: -0.85, z: 0, fit: [150, 130], open: 1 },
  back: { x: 0.12, y: 3.4, z: 0.05, fit: [100, 145], lift: -10 },
  full: { x: 0, y: 0, z: 0, fit: [58, 100] },
};

const open = {
  shell_front: 32,
  screen: 32,
  keys: 32,
  board: 0,
  shell_back: -28,
};

export const console3d = {
  poses,
  open,
  colours: {},
  key: /^key_(up|down|left|right|a|b|x|y|start|select)$/,
  controls: {},
};
