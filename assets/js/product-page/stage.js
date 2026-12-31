// The 3D product on a landing page: a GLB with one named node per part, a live screen, keys that go down,
// an opened view and colours. What differs per product comes from its model.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const KEY_TRAVEL = 0.7;
const WHEEL_TRAVEL = 0.8;
/** How far the wheel is dragged or scrolled for one click, in pixels. */
const WHEEL_CLICK = 12;
const SCROLL_CLICK = 40;
/** Space around the wheel that also counts as the wheel, in pixels. */
const WHEEL_MARGIN = 28;
/** Resting on the wheel for this long pushes it in. */
const PUSH_AFTER_MS = 400;

/**
 * Resolves once the model is drawn, or rejects when there is no WebGL.
 * `product` describes the model:
 *   poses: turn of the model in radians and `fit`, the space in mm (width, height) that must stay in view.
 *     The first pose sways. `open: 1` opens the model, `lift` moves it up in mm, `hide` lists parts to leave out.
 *   open: how far each part moves along the model's depth when it opens, in mm. Keys move
 *     by `keys`, or with shell_front. A node can also carry its own distance in the GLB, as extras.open.
 *   colours: material colours per choice.
 *   key: pattern for the names of the key nodes. Keep it strict, three.js names their child meshes key_x_1.
 *   controls: other parts that can be used, as part name to key. The key "wheel" turns.
 *   slides: switches that slide up, as part name to travel in mm.
 * `labels` maps part names to elements that follow the part while the model is open.
 *
 * What visitors do with the model, several fingers at once:
 *   onKey(key, down): a key goes down, and up again.
 *   onWheel(clicks): the wheel is dragged or scrolled, up is positive. Scrolling anywhere on the model works
 *     while a key is down.
 *   onWheelPush(down): the wheel is tapped, or pushed in by resting on it. It can be dragged while it is in.
 *   onSlide(part): a slide switch is tapped or dragged.
 *   onTurn(x, y): the model is dragged. How far it is turned from its pose, in radians.
 * The page shows the result with hold(), turnWheel(), pushWheel() and slide(), also for its own buttons and keyboard.
 */
export async function createStage({ product, canvas, screenCanvas, modelUrl, labels, reducedMotion, onKey, onWheel, onWheelPush, onSlide, onTurn }) {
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
    if (object.name in product.open || 'open' in object.userData || product.key.test(object.name)) {
      // Parts move in their parent's units, whatever scale the export used
      const unit = object.parent.getWorldScale(new THREE.Vector3()).z;
      parts[object.name] = { object, home: object.position.z, unit, side: object.position.x, height: object.position.y, push: 0, down: false, open: object.userData.open };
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
  const openBy = (name) => product.open[name] ?? parts[name].open ?? product.open.keys ?? product.open.shell_front;

  const texture = new THREE.CanvasTexture(screenCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  const screenMaterial = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  fillScreen(parts.screen.object, screenMaterial);

  const firstPose = Object.values(product.poses)[0];
  let pose = firstPose;
  const now = { x: pose.x, y: pose.y, z: pose.z, w: pose.fit[0], h: pose.fit[1], lift: pose.lift ?? 0, open: 0 };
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
    const sway = reducedMotion.matches || pose !== firstPose ? 0 : Math.sin(stamp / 1600) * 0.07;
    const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-seconds * 7);
    const target = {
      x: pose.x + turn.x,
      y: pose.y + turn.y + sway,
      z: pose.z,
      w: pose.fit[0],
      h: pose.fit[1],
      lift: pose.lift ?? 0,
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
      if (part.down) {
        part.push = 1;
      } else {
        part.push = part.push > 0.02 ? part.push * Math.exp(-seconds * 12) : 0;
      }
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
    model.position.y = now.lift;
    const span = Math.max(now.h, now.w / camera.aspect);
    camera.position.z = span / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    placeLabels();
  };

  const { slides = {} } = product;
  const raycaster = new THREE.Raycaster();
  const controlAt = ({ clientX, clientY }) => {
    const box = canvas.getBoundingClientRect();
    const at = new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2);
    raycaster.setFromCamera(at, camera);
    const hit = raycaster.intersectObject(model, true).find(({ object }) => object.visible);
    for (let object = hit?.object; object; object = object.parent) {
      if (product.key.test(object.name)) {
        return object.name.replace('key_', '');
      }
      if (object.name in slides) {
        return object.name;
      }
      if (object.name in product.controls) {
        return product.controls[object.name];
      }
    }
    return nearWheel(clientX - box.left, clientY - box.top) ? 'wheel' : null;
  };
  /** Only the edge of the wheel sticks out, too thin for a finger, so the space around it counts too. */
  const nearWheel = (x, y) => {
    if (!Object.values(product.controls).includes('wheel')) {
      return false;
    }
    const bounds = new THREE.Box3().setFromObject(parts.wheel.object);
    const { clientWidth: width, clientHeight: height } = canvas;
    const corners = Array.from({ length: 8 }, (_, i) => {
      point.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).project(camera);
      return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height];
    });
    const within = (value, all, margin) => value > Math.min(...all) - margin && value < Math.max(...all) + margin;
    return within(x, corners.map(([left]) => left), WHEEL_MARGIN) && within(y, corners.map(([, top]) => top), WHEEL_MARGIN / 2);
  };

  const turnBy = (dx, dy) => {
    turn.y += dx * 0.01;
    turn.x = THREE.MathUtils.clamp(turn.x + dy * 0.006, -0.9, 0.9);
    onTurn?.(turn.x, turn.y);
  };

  /** What a finger or the mouse does from the moment it goes down: { move(event), end() }. */
  const holdKey = (key) => {
    onKey(key, true);
    return { move() {}, end: () => onKey(key, false) };
  };
  const useSlide = (part) => {
    onSlide(part);
    return { move() {}, end() {} };
  };
  const useWheel = (event) => {
    let from = event.clientY;
    let turned = false;
    let pushed = false;
    const timer = setTimeout(() => {
      pushed = true;
      onWheelPush(true);
    }, PUSH_AFTER_MS);
    return {
      move({ clientY }) {
        const clicks = Math.trunc((from - clientY) / WHEEL_CLICK);
        if (clicks) {
          clearTimeout(timer);
          turned = true;
          from -= clicks * WHEEL_CLICK;
          onWheel(clicks);
        }
      },
      end(finished) {
        clearTimeout(timer);
        if (finished && !turned && !pushed) {
          onWheelPush(true);
          pushed = true;
        }
        if (pushed) {
          onWheelPush(false);
        }
      },
    };
  };
  const turnModel = (event) => {
    let { clientX, clientY } = event;
    return {
      move(to) {
        turnBy(to.clientX - clientX, to.clientY - clientY);
        ({ clientX, clientY } = to);
      },
      end() {},
    };
  };

  const use = (control, event) => {
    if (!control) {
      return turnModel(event);
    }
    if (control === 'wheel') {
      return useWheel(event);
    }
    return control in slides ? useSlide(control) : holdKey(control);
  };

  const pointers = new Map();
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, use(controlAt(event), event));
  });
  canvas.addEventListener('pointermove', (event) => {
    const pointer = pointers.get(event.pointerId);
    if (pointer) {
      pointer.move(event);
    } else if (event.pointerType === 'mouse') {
      canvas.style.cursor = controlAt(event) ? 'pointer' : '';
    }
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, ({ pointerId }) => {
      pointers.get(pointerId)?.end(type === 'pointerup');
      pointers.delete(pointerId);
    });
  }
  // A finger on a control must not scroll the page away under it
  canvas.addEventListener(
    'touchstart',
    (event) => {
      if (event.cancelable && [...event.changedTouches].some(controlAt)) {
        event.preventDefault();
      }
    },
    { passive: false },
  );
  let scrolled = 0;
  canvas.addEventListener(
    'wheel',
    (event) => {
      const anyDown = Object.values(parts).some((part) => part.down);
      if (event.ctrlKey || (!anyDown && controlAt(event) !== 'wheel')) {
        return;
      }
      event.preventDefault();
      // A mouse wheel moves in big steps, a touchpad in many small ones
      scrolled += THREE.MathUtils.clamp(event.deltaMode ? event.deltaY * SCROLL_CLICK : event.deltaY, -SCROLL_CLICK, SCROLL_CLICK);
      const clicks = Math.trunc(scrolled / SCROLL_CLICK);
      if (clicks) {
        scrolled -= clicks * SCROLL_CLICK;
        onWheel(-clicks);
      }
    },
    { passive: false },
  );

  frame(last);

  return {
    setPose(name) {
      pose = product.poses[name];
      for (const [part, { object }] of Object.entries(parts)) {
        object.visible = !pose.hide?.includes(part);
      }
      // Unwind whole turns from dragging, so the next pose takes the short way round
      now.y -= Math.round((now.y - pose.y) / (2 * Math.PI)) * 2 * Math.PI;
      turn = { x: 0, y: 0 };
      onTurn?.(0, 0);
      dirty = true;
    },
    setColour(name) {
      for (const [material, colour] of Object.entries(product.colours[name])) {
        materials[material]?.color.set(colour);
      }
      dirty = true;
    },
    /** Show a key down or up. A quick tap still shows. */
    hold(key, down) {
      const part = parts[`key_${key}`];
      if (part) {
        part.down = down;
        part.push = Math.max(part.push, Number(down));
      }
    },
    turnWheel(clicks) {
      parts.wheel.object.rotation.z += clicks * 0.35;
      dirty = true;
    },
    pushWheel(down) {
      parts.wheel.object.position.x = parts.wheel.side - (down ? WHEEL_TRAVEL / parts.wheel.unit : 0);
      dirty = true;
    },
    slide(name, on) {
      const { object, height, unit } = parts[name];
      object.position.y = height + (on ? slides[name] / unit : 0);
      dirty = true;
    },
    /** Off darkens the whole screen. */
    setBacklight(on) {
      screenMaterial.color.set(on ? '#fff' : '#000');
      dirty = true;
    },
    /** Light keys up: key name to colour, or null for off. Colours are drawn as given, like an LED, at `level` 1. */
    setLights(lights, level = 1) {
      for (const [key, colour] of Object.entries(lights)) {
        const part = parts[`key_${key}`];
        const light = colour && `${colour} ${level}`;
        if (part && part.light !== light) {
          part.light = light;
          lightUp(part, colour, level);
          dirty = true;
        }
      }
    },
    /** Lean the model on top of its pose, in radians. */
    lean(x, y = 0) {
      turn = { x, y };
    },
    screenChanged() {
      texture.needsUpdate = true;
      dirty = true;
    },
  };
}

/** Swap the materials of a key for its light, and back. */
export function lightUp(part, colour, level) {
  part.object.traverse((mesh) => {
    if (!mesh.isMesh) {
      return;
    }
    mesh.userData.unlit ??= mesh.material;
    mesh.userData.lit ??= new THREE.MeshStandardMaterial({ roughness: 0.4 });
    mesh.material = colour ? mesh.userData.lit : mesh.userData.unlit;
    if (colour) {
      mesh.material.color.set(colour);
      mesh.material.emissive.set(colour);
      mesh.material.color.multiplyScalar(Math.min(level, 1));
      mesh.material.emissiveIntensity = 0.8 * level;
    }
  });
}

/** Put the material on the screen part, over its whole face. The GLB may come without UVs. */
export function fillScreen(part, material) {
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
    mesh.material = material;
  });
}
