// The 3D player. The model is static/models/music-player.glb, with one named node per part:
// shell_front, shell_back, display, screen, board, battery, clip, screw_1, screw_2, wheel, hold and key_*.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Turn of the model in radians, and the space in mm (width, height) that must stay in view. */
const POSES = {
  hero: { x: 0.12, y: -0.52, z: 0.09, fit: [50, 72] },
  use: { x: 0, y: -0.12, z: 0, fit: [46, 70] },
  jack: { x: 0.95, y: 0.42, z: 0, fit: [54, 64] },
  clip: { x: 0.1, y: 2.55, z: 0.06, fit: [52, 74] },
  sync: { x: 0.02, y: 0.3, z: -0.04, fit: [46, 70] },
  inside: { x: 0.24, y: -0.98, z: 0, fit: [140, 98], open: 1 },
  colour: { x: 0.12, y: 0.55, z: -0.08, fit: [52, 74] },
};

/** How far each part moves along the player's depth when it opens, in mm. */
const OPEN = { shell_front: 52, display: 25, screen: 25, wheel: 5, board: 5, battery: -14, hold: -33, shell_back: -33, screw_1: -44, screw_2: -44, clip: -54 };
const KEY = /^key_[a-z]+$/;
const KEY_TRAVEL = 0.7;

export const COLOURS = {
  chili: { shell: '#ff3030', keys: '#140407', glyph: '#f4f1ea', glyph_play: '#ff3030', mark: '#140407' },
  leaf: { shell: '#2eac00', keys: '#07080c', glyph: '#f4f1ea', glyph_play: '#6fe33a', mark: '#07080c' },
  ink: { shell: '#262c38', keys: '#ff3030', glyph: '#140407', glyph_play: '#140407', mark: '#ff3030' },
  bone: { shell: '#e9e4d8', keys: '#ff3030', glyph: '#140407', glyph_play: '#140407', mark: '#4c0710' },
};

/**
 * Resolves once the model is drawn, or rejects when there is no WebGL.
 * `labels` maps part names to elements that follow the part while the player is open.
 */
export async function createStage({ canvas, screenCanvas, modelUrl, labels, reducedMotion, onPress }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(60, 90, 140);
  const rim = new THREE.DirectionalLight(0xffffff, 1.4);
  rim.position.set(-90, 40, -90);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 2000);

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl);
  const model = new THREE.Group();
  gltf.scene.scale.setScalar(1000); // glTF is in metres, this scene in mm
  model.add(gltf.scene);
  scene.add(model);

  const parts = {};
  const materials = {};
  model.updateMatrixWorld(true);
  gltf.scene.traverse((object) => {
    if (object.name in OPEN || KEY.test(object.name)) {
      // Parts move in their parent's units, whatever scale the export used
      const unit = object.parent.getWorldScale(new THREE.Vector3()).z;
      parts[object.name] = { object, home: object.position.z, unit, push: 0 };
    }
    if (object.isMesh) {
      const { material } = object;
      materials[material.name] = material;
      if (material.metalness > 0.5) {
        material.envMap = scene.environment;
        material.envMapIntensity = 1.3;
      }
    }
  });
  const openBy = (name) => OPEN[name] ?? OPEN.shell_front; // keys move with the front shell

  const texture = new THREE.CanvasTexture(screenCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  fillScreen(parts.screen.object, texture);

  let pose = POSES.hero;
  const now = { x: pose.x, y: pose.y, z: pose.z, w: pose.fit[0], h: pose.fit[1], open: 0 };
  let turn = { x: 0, y: 0 }; // added by dragging
  let dirty = true;
  let visible = true;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (width && height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      dirty = true;
    }
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }).observe(canvas);

  const point = new THREE.Vector3();
  const placeLabels = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    for (const [name, element] of Object.entries(labels)) {
      const { object, home, unit } = parts[name];
      point.set(0, 0, (object.position.z - home) * unit).applyMatrix4(model.matrixWorld).project(camera);
      element.style.setProperty('--x', `${((point.x + 1) / 2) * width}px`);
      element.style.setProperty('--y', `${((1 - point.y) / 2) * height}px`);
    }
  };

  let last = performance.now();
  const frame = (stamp) => {
    requestAnimationFrame(frame);
    const seconds = Math.min(0.05, (stamp - last) / 1000);
    last = stamp;
    if (!visible) {
      return;
    }
    const sway = reducedMotion.matches || pose !== POSES.hero ? 0 : Math.sin(stamp / 1600) * 0.07;
    const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-seconds * 7);
    const target = {
      x: pose.x + turn.x,
      y: pose.y + turn.y + sway,
      z: pose.z,
      w: pose.fit[0],
      h: pose.fit[1],
      open: pose.open ?? 0,
    };
    let moved = false;
    for (const name of Object.keys(target)) {
      const change = target[name] - now[name];
      if (Math.abs(change) > 0.0005) {
        now[name] += change * ease;
        moved = true;
      }
    }
    for (const [name, part] of Object.entries(parts)) {
      part.push = part.push > 0.02 ? part.push * Math.exp(-seconds * 12) : 0;
      const z = part.home + (openBy(name) * now.open - part.push * KEY_TRAVEL) / part.unit;
      if (z !== part.object.position.z) {
        part.object.position.z = z;
        moved = true;
      }
    }
    if (!moved && !dirty) {
      return;
    }
    dirty = false;
    model.rotation.set(now.x, now.y, now.z);
    const span = Math.max(now.h, now.w / camera.aspect);
    camera.position.z = span / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    placeLabels();
  };

  // Drag to turn, tap to press
  const raycaster = new THREE.Raycaster();
  const partAt = (event) => {
    const box = canvas.getBoundingClientRect();
    const at = new THREE.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    raycaster.setFromCamera(at, camera);
    for (let object = raycaster.intersectObject(model, true)[0]?.object; object; object = object.parent) {
      if (KEY.test(object.name) || object.name === 'wheel' || object.name === 'hold') {
        return object.name;
      }
    }
    return null;
  };
  let drag = null;
  canvas.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, y: event.clientY, travel: 0 };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) {
      if (event.pointerType === 'mouse') {
        canvas.style.cursor = partAt(event) ? 'pointer' : '';
      }
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag = { x: event.clientX, y: event.clientY, travel: drag.travel + Math.abs(dx) + Math.abs(dy) };
    turn.y += dx * 0.01;
    turn.x = THREE.MathUtils.clamp(turn.x + dy * 0.006, -0.9, 0.9);
  });
  canvas.addEventListener('pointerup', (event) => {
    const name = drag && drag.travel < 8 && partAt(event);
    drag = null;
    if (name) {
      onPress(name === 'wheel' ? 'select' : name.replace('key_', ''));
    }
  });
  canvas.addEventListener('pointercancel', () => {
    drag = null;
  });

  frame(last);

  return {
    setPose(name) {
      pose = POSES[name];
      // Unwind whole turns from dragging, so the next pose takes the short way round
      now.y -= Math.round((now.y - pose.y) / (2 * Math.PI)) * 2 * Math.PI;
      turn = { x: 0, y: 0 };
      dirty = true;
    },
    setColour(name) {
      for (const [material, colour] of Object.entries(COLOURS[name])) {
        materials[material]?.color.set(colour);
      }
      dirty = true;
    },
    /** Show that a key went down or the wheel turned. */
    push(key) {
      if (key === 'up' || key === 'down') {
        parts.wheel.object.rotation.z += key === 'up' ? 0.35 : -0.35;
        dirty = true;
      }
      const part = parts[`key_${key}`];
      if (part) {
        part.push = 1;
      }
    },
    screenChanged() {
      texture.needsUpdate = true;
      dirty = true;
    },
  };
}

/** Put the texture on the screen part, over its whole face. The GLB may come without UVs. */
function fillScreen(part, texture) {
  part.traverse((mesh) => {
    if (!mesh.isMesh) {
      return;
    }
    const { position } = mesh.geometry.attributes;
    const box = new THREE.Box3().setFromBufferAttribute(position);
    const size = box.getSize(new THREE.Vector3());
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      uv[i * 2] = (position.getX(i) - box.min.x) / size.x;
      uv[i * 2 + 1] = (position.getY(i) - box.min.y) / size.y;
    }
    mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  });
}
