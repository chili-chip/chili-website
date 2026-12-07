// Loads the console web model (static/models/console.glb, built by
// scripts/console-model/build.mjs) and gives access to its modules by name.
// Used by the landing hero (console-stage.js) and the poster renders
// (scripts/console-model/posters.mjs), so both look the same.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const MODEL_URL = '/models/console.glb';

/** Node names in the model; the contract with scripts/console-model/modules.mjs. */
export const MODULES = [
  'display',
  'buttons',
  'brain',
  'audio',
  'radio',
  'utility',
  'battery',
];
export const BOARD = 'board';

/**
 * Load the model. Returns the glTF scene, its parts by name and the screen
 * mesh (the topmost flat panel of the display module), or null when not found.
 */
export async function loadConsoleModel(url = MODEL_URL) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;

  const parts = new Map();
  for (const name of [...MODULES, BOARD]) {
    const node = scene.getObjectByName(name);
    if (node) {
      parts.set(name, node);
    }
  }

  scene.traverse((object) => {
    if (!object.isMesh) {
      return;
    }
    object.castShadow = true;
    object.receiveShadow = true;
    object.material = restyle(object.material);
  });

  scene.updateMatrixWorld(true);
  const display = parts.get('display');
  const screen = display ? findScreen(display) : null;
  return { scene, parts, screen };
}

/**
 * KiCad colours, slightly lifted, with flat shading: the model has no
 * normals (they cost more than they add on CAD parts).
 */
function restyle(material) {
  const color = material.color ? material.color.clone() : new THREE.Color(0x6f7d96);
  // The panel added by the model build is meant to stay dark.
  if (!['panel', 'screen'].includes(material.name)) {
    color.offsetHSL(0, 0.04, 0.14);
  }
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.12,
    roughness: 0.62,
    flatShading: true,
  });
}

/**
 * The screen is the highest flat, roughly rectangular mesh in the display
 * module. Returns its box in the display module's space.
 */
function findScreen(display) {
  const toDisplay = new THREE.Matrix4().copy(display.matrixWorld).invert();
  let best = null;
  display.traverse((object) => {
    if (!object.isMesh) {
      return;
    }
    object.geometry.computeBoundingBox();
    const box = object.geometry.boundingBox
      .clone()
      .applyMatrix4(new THREE.Matrix4().multiplyMatrices(toDisplay, object.matrixWorld));
    const size = box.getSize(new THREE.Vector3());
    const axes = ['x', 'y', 'z'].sort((a, b) => size[a] - size[b]);
    const [thin, mid, long] = axes.map((axis) => size[axis]);
    if (thin > mid * 0.2 || mid / long < 0.6) {
      return;
    }
    const top = box.max[axes[0]];
    const area = mid * long;
    if (!best || top > best.top + 1e-4 || (Math.abs(top - best.top) <= 1e-4 && area > best.area)) {
      best = { mesh: object, box, axes, top, area };
    }
  });
  return best;
}

/**
 * Put a texture on the screen as a square plane just above it (games are
 * square), a child of the display module so it follows the module when
 * exploded. Faces the board's front with the image's top towards the board's
 * top edge.
 */
export function addScreenTexture(parts, screen, texture) {
  if (!screen) {
    return null;
  }
  const display = parts.get('display');
  const { box, axes } = screen;
  const size = box.getSize(new THREE.Vector3());
  const [thinAxis, vAxis, uAxis] = axes;
  const side = Math.min(size[uAxis], size[vAxis]) * 0.96;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(side, side),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  plane.position.copy(box.getCenter(new THREE.Vector3()));
  plane.position[thinAxis] = box.max[thinAxis] + size[thinAxis] * 0.5 + 1e-4;
  // In KiCad's glTF space the front faces +y and the board's top edge is -z:
  // turning the plane -90 degrees about x maps its normal to +y and its up to -z.
  const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const displayTurn = new THREE.Quaternion();
  display.matrixWorld.decompose(new THREE.Vector3(), displayTurn, new THREE.Vector3());
  plane.quaternion.copy(displayTurn.invert().multiply(facing));
  plane.renderOrder = 2;
  display.add(plane);
  return plane;
}

/**
 * Move each module away from the board along the board's normal: front
 * modules up, back modules down; modules nearest the board move least.
 * amount 0 is assembled; 1 spreads them by about the board's width.
 */
export function explode(parts, amount) {
  const board = parts.get(BOARD);
  if (!board) {
    return;
  }
  if (!board.userData.explode) {
    planExplode(parts, board);
  }
  for (const [name, node] of parts) {
    const plan = node.userData.explode;
    if (!plan || name === BOARD) {
      continue;
    }
    node.position.copy(plan.home).addScaledVector(plan.direction, plan.distance * amount);
  }
}

function planExplode(parts, board) {
  const root = board.parent;
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const boardBox = new THREE.Box3().setFromObject(board).applyMatrix4(toRoot);
  const boardSize = boardBox.getSize(new THREE.Vector3());
  const normalAxis = ['x', 'y', 'z'].sort((a, b) => boardSize[a] - boardSize[b])[0];
  const middle = boardBox.getCenter(new THREE.Vector3())[normalAxis];
  const step = Math.max(boardSize.x, boardSize.y, boardSize.z) * 0.22;

  board.userData.explode = { home: board.position.clone() };
  const front = [];
  const back = [];
  for (const [name, node] of parts) {
    if (name === BOARD) {
      continue;
    }
    const box = new THREE.Box3().setFromObject(node).applyMatrix4(toRoot);
    const offset = box.getCenter(new THREE.Vector3())[normalAxis] - middle;
    (offset >= 0 ? front : back).push({ node, offset: Math.abs(offset) });
  }
  for (const [side, sign] of [
    [front, 1],
    [back, -1],
  ]) {
    side.sort((a, b) => a.offset - b.offset);
    side.forEach(({ node }, index) => {
      const direction = new THREE.Vector3();
      direction[normalAxis] = sign;
      // Node positions are in the parent's space; the parent is the root here.
      node.userData.explode = {
        home: node.position.clone(),
        direction,
        distance: step * (index + 1),
      };
    });
  }
}
