// Interactive 3D chilichip console for the landing page hero.
// Lighting and screen animation follow the console stage on the chili platform
// landing page (chili-platform-frontend src/app/features/landing/console-stage.ts).
// The model is the latest released board, built by scripts/console-model/build.mjs.
// The hero image stays underneath as the fallback when WebGL or the model is unavailable.
import * as THREE from 'three';
import { addScreenTexture, loadConsoleModel } from './console-model.js';

/** Space Fighters TURBO gameplay: 150 frames of 128x128 in a 15 column sprite sheet. */
const SCREEN_SHEET_URL = '/models/console-screen.png';
const SCREEN_FRAME_SIZE = 128;
const SCREEN_FRAME_COUNT = 150;
const SCREEN_FRAME_MS = 70;
/** Longest axis after normalize. */
const TARGET_SIZE = 5.5;
/** The hero card is 4:3, not the platform's tall column, so the camera sits closer. */
const CAMERA_ZOOM = 1.35;

for (const stage of document.querySelectorAll('[data-console-stage]')) {
  void mount(stage);
}

async function mount(stage) {
  const canvas = stage.querySelector('canvas');
  if (!canvas) {
    return;
  }
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedQuery.matches;
  reducedQuery.addEventListener('change', (event) => {
    reduced = event.matches;
  });

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return;
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 200);

  let root;
  try {
    root = await loadConsole();
  } catch {
    renderer.dispose();
    return;
  }
  scene.add(root);

  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const focus = bounds.getCenter(new THREE.Vector3());
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  const fitDistance =
    (sphere.radius || 0.5) / Math.sin((camera.fov * Math.PI) / 360) / CAMERA_ZOOM;
  camera.near = Math.max(0.01, fitDistance / 100);
  camera.far = fitDistance * 20;
  camera.position.set(
    focus.x + fitDistance * 0.08,
    focus.y + sphere.radius * 0.35,
    focus.z + fitDistance * 1.05,
  );
  camera.lookAt(focus);
  const modelBaseY = root.position.y;
  root.rotation.order = 'YXZ';

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShadowMaterial({ opacity: 0.38 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = focus.y - sphere.radius * 0.92;
  ground.receiveShadow = true;
  scene.add(ground);

  scene.add(new THREE.AmbientLight(0xc5cedd, 0.75));
  const key = new THREE.DirectionalLight(0xfff6ee, 3.6);
  key.position.set(2.8, 4.6, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 16;
  key.shadow.camera.left = -2.5;
  key.shadow.camera.right = 2.5;
  key.shadow.camera.top = 2.5;
  key.shadow.camera.bottom = -2.5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff3b3b, 1.15);
  rim.position.set(-3.5, 1.6, -2.4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x7dffb3, 0.5);
  fill.position.set(-2.2, 0.4, 3.2);
  scene.add(fill);

  // Drag to turn
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let yaw = 0.12;
  let pitch = -0.22;
  const stopDrag = () => {
    dragging = false;
  };
  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) {
      return;
    }
    yaw += (event.clientX - lastX) * 0.008;
    pitch = clamp(pitch + (event.clientY - lastY) * 0.005, -0.7, 0.45);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);
  canvas.addEventListener('lostpointercapture', stopDrag);

  const resize = () => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (width === 0 || height === 0) {
      return;
    }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  let bobTime = 0;
  let lastStamp = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastStamp) / 1000);
    lastStamp = now;
    bobTime += dt;
    root.rotation.y = yaw;
    root.rotation.x = pitch;
    root.position.y = modelBaseY + (reduced ? 0 : Math.sin(bobTime * 1.35) * 0.06);
    renderer.render(scene, camera);
  };
  renderer.render(scene, camera);
  stage.classList.add('is-live');
  requestAnimationFrame(frame);
}

async function loadConsole() {
  const [model, screen] = await Promise.all([loadConsoleModel(), loadScreenTexture()]);
  addScreenTexture(model.parts, model.screen, screen);

  const root = new THREE.Group();
  const scaled = new THREE.Group();
  const offset = new THREE.Group();
  const orient = new THREE.Group();
  orient.rotation.set(Math.PI / 2 - 0.35, 0.55, 0);
  orient.add(model.scene);
  offset.add(orient);
  scaled.add(offset);
  root.add(scaled);

  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(orient);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  offset.position.copy(center).multiplyScalar(-1);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  scaled.scale.setScalar(TARGET_SIZE / maxDim);
  root.updateMatrixWorld(true);
  return root;
}

async function loadScreenTexture() {
  const sheet = await loadImage(SCREEN_SHEET_URL);
  const columns = Math.floor(sheet.naturalWidth / SCREEN_FRAME_SIZE);
  const size = SCREEN_FRAME_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Screen canvas unavailable');
  }
  context.imageSmoothingEnabled = false;

  let frame = 0;
  const draw = () => {
    const x = (frame % columns) * size;
    const y = Math.floor(frame / columns) * size;
    context.drawImage(sheet, x, y, size, size, 0, 0, size, size);
  };
  draw();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  window.setInterval(() => {
    frame = (frame + 1) % SCREEN_FRAME_COUNT;
    draw();
    texture.needsUpdate = true;
  }, SCREEN_FRAME_MS);
  return texture;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load ${url}`));
    image.src = url;
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
