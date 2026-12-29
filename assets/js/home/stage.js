// All devices of the landing page in one 3D view. The view stays on the screen while the page scrolls under it, and
// each device goes to the place the page keeps for it (.hm-slot), so the layout is plain CSS.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fillScreen, lightUp } from '../product-page/stage.js';
import { placeAt } from './place.js';

const FIELD_OF_VIEW = 24;
const KEY_TRAVEL = 0.0007; // metres, as the models
/** How far the devices lean towards the mouse, in radians. */
const LEAN = 0.16;
/** How far a device is turned when it comes into view. */
const ARRIVE_TURN = 2.4;

/**
 * `devices` are { name, modelUrl, product, colour, hide, screen, slots }: `product` is the device's model.js, `screen`
 * the canvas on its display, `slots` a list of { element, pose }. `onKey(device, key, down)` hears the keys.
 * Rejects when there is no WebGL.
 */
export async function createHomeStage({ canvas, devices, reducedMotion, onKey }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  const light = new THREE.DirectionalLight(0xffffff, 1.7);
  light.position.set(60, 90, 140);
  const rim = new THREE.DirectionalLight(0xffffff, 1.4);
  rim.position.set(-90, 40, -90);
  scene.add(light, rim);
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 10, 10000);

  const models = await Promise.all(devices.map((device) => loadDevice(device, scene)));

  // One unit is one CSS pixel at the depth of the devices
  let width = 0;
  let height = 0;
  const resize = () => {
    ({ clientWidth: width, clientHeight: height } = canvas);
    if (width && height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = height / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
      camera.updateProjectionMatrix();
    }
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }).observe(canvas);

  const mouse = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  window.addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
    if (pointerType === 'mouse') {
      mouse.x = (clientX / window.innerWidth) * 2 - 1;
      mouse.y = (clientY / window.innerHeight) * 2 - 1;
    }
  });

  const draw = (stamp, seconds) => {
    const still = reducedMotion.matches;
    const follow = 1 - Math.exp(-seconds * 5);
    lean.x += ((still ? 0 : mouse.y * LEAN) - lean.x) * follow;
    lean.y += ((still ? 0 : mouse.x * LEAN) - lean.y) * follow;
    const view = canvas.getBoundingClientRect();
    models.forEach((model, i) => {
      const slots = model.slots.map(({ element, pose }) => {
        const box = element.getBoundingClientRect();
        return { x: box.left + box.width / 2 - view.left, y: box.top + box.height / 2 - view.top, height: box.height, pose };
      });
      const place = placeAt(slots, height);
      const { group, turn } = model;
      group.visible = place.y > -place.height && place.y < height + place.height;
      if (!group.visible) {
        return;
      }
      if (!model.held) {
        const back = Math.exp(-seconds * 1.6);
        turn.x *= back;
        turn.y *= back;
      }
      const float = still ? 0 : Math.sin(stamp / 1500 + i * 2);
      const arriving = still ? 0 : place.arriving;
      group.position.set(place.x - width / 2, height / 2 - place.y + float * place.height * 0.012, 0);
      group.scale.setScalar(place.height / model.height);
      // Without this a device at the edge of the view would show its side
      const face = { x: Math.atan(group.position.y / camera.position.z), y: -Math.atan(group.position.x / camera.position.z) };
      group.rotation.set(
        place.pose.x + face.x + turn.x + lean.x,
        place.pose.y + face.y + turn.y + lean.y + float * 0.04 - arriving * ARRIVE_TURN,
        place.pose.z + arriving * 0.3,
      );
      for (const key of Object.values(model.keys)) {
        key.push = key.down ? 1 : key.push * Math.exp(-seconds * 12);
        key.object.position.z = key.home - (key.push * KEY_TRAVEL) / key.unit;
      }
    });
    renderer.render(scene, camera);
  };

  let last = performance.now();
  const frame = (stamp) => {
    requestAnimationFrame(frame);
    const seconds = Math.min(0.05, Math.max(0, stamp - last) / 1000);
    last = stamp;
    if (visible && width && height) {
      draw(stamp, seconds);
    }
  };

  const raycaster = new THREE.Raycaster();
  /** The device under the pointer, and its key if there is one. */
  const hitAt = ({ clientX, clientY }) => {
    const box = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), camera);
    const groups = models.filter(({ group }) => group.visible).map(({ group }) => group);
    const [hit] = raycaster.intersectObjects(groups, true).filter(({ object }) => object.visible);
    let key = null;
    for (let object = hit?.object; object; object = object.parent) {
      const model = models.find(({ group }) => group === object);
      if (model) {
        return { model, key };
      }
      const name = object.name.replace('key_', '');
      key ??= models.some(({ keys }) => keys[name]?.object === object) ? name : null;
    }
    return null;
  };

  const pointers = new Map();
  canvas.addEventListener('pointerdown', (event) => {
    const hit = event.button === 0 && hitAt(event);
    if (!hit) {
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { ...hit, x: event.clientX, y: event.clientY });
    if (hit.key) {
      onKey(hit.model.name, hit.key, true);
    } else {
      hit.model.held = true;
      canvas.style.cursor = 'grabbing';
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) {
      if (event.pointerType === 'mouse') {
        const hit = hitAt(event);
        canvas.style.cursor = hit ? (hit.key ? 'pointer' : 'grab') : '';
      }
      return;
    }
    if (!pointer.key) {
      const { turn } = pointer.model;
      turn.y += (event.clientX - pointer.x) * 0.01;
      turn.x = THREE.MathUtils.clamp(turn.x + (event.clientY - pointer.y) * 0.006, -0.9, 0.9);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, ({ pointerId }) => {
      const pointer = pointers.get(pointerId);
      pointers.delete(pointerId);
      if (pointer?.key) {
        onKey(pointer.model.name, pointer.key, false);
      } else if (pointer) {
        pointer.model.held = false;
        canvas.style.cursor = '';
        // the short way back
        pointer.model.turn.y = THREE.MathUtils.euclideanModulo(pointer.model.turn.y + Math.PI, 2 * Math.PI) - Math.PI;
      }
    });
  }
  // A finger on a key must not scroll the page away under it
  canvas.addEventListener(
    'touchstart',
    (event) => {
      if (event.cancelable && [...event.changedTouches].some((touch) => hitAt(touch)?.key)) {
        event.preventDefault();
      }
    },
    { passive: false },
  );

  requestAnimationFrame(frame);

  const byName = Object.fromEntries(models.map((model) => [model.name, model]));
  return {
    /** Show a key down or up. A quick tap still shows. */
    hold(device, name, down) {
      const key = byName[device].keys[name];
      if (key) {
        key.down = down;
        key.push = Math.max(key.push, Number(down));
      }
    },
    screenChanged(device) {
      byName[device].texture.needsUpdate = true;
    },
    /** Light keys up: key name to colour, or null for off. */
    setLights(device, lights) {
      for (const [name, colour] of Object.entries(lights)) {
        const key = byName[device].keys[name];
        if (key && key.light !== colour) {
          key.light = colour;
          lightUp(key, colour, 1);
        }
      }
    },
  };
}

async function loadDevice({ name, modelUrl, product, colour, hide = [], screen, slots }, scene) {
  const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl);
  model.updateMatrixWorld(true);

  const keys = {};
  const body = new THREE.Box3();
  let screenPart;
  model.traverse((object) => {
    if (product.key.test(object.name)) {
      keys[object.name.replace('key_', '')] = { object, home: object.position.z, unit: object.parent.getWorldScale(new THREE.Vector3()).z, push: 0, down: false, light: null };
    } else if (object.name === 'shell_front' || object.name === 'shell_back') {
      body.expandByObject(object);
    } else if (object.name === 'screen') {
      screenPart = object;
    } else if (hide.includes(object.name)) {
      object.visible = false;
    }
    if (object.isMesh) {
      const { material } = object;
      if (colour?.[material.name]) {
        material.color.set(colour[material.name]);
      }
      if (material.metalness > 0.5) {
        material.envMap = scene.environment;
        material.envMapIntensity = 1.3;
      }
    }
  });

  const texture = new THREE.CanvasTexture(screen);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  fillScreen(screenPart, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));

  // The case is centred on the place, whatever sticks out of it
  model.position.sub(body.getCenter(new THREE.Vector3()));
  const group = new THREE.Group();
  group.add(model);
  scene.add(group);
  return { name, slots, group, keys, texture, height: body.getSize(new THREE.Vector3()).y, turn: { x: 0, y: 0 }, held: false };
}
