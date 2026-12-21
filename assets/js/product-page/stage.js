// The 3D product on a landing page: a GLB with one named node per part, a live screen, keys that go down,
// an opened view and colours. What differs per product comes from its model.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const KEY_TRAVEL = 0.7;

/**
 * Resolves once the model is drawn, or rejects when there is no WebGL.
 * `product` describes the model:
 *   poses: turn of the model in radians and `fit`, the space in mm (width, height) that must stay in view.
 *     The first pose sways. `open: 1` opens the model, `lift` moves it up in mm, `hide` lists parts to leave out.
 *   open: how far each part moves along the model's depth when it opens, in mm. Keys move
 *     by `keys`, or with shell_front.
 *   colours: material colours per choice.
 *   key: pattern for the names of the key nodes. Keep it strict, three.js names their child meshes key_x_1.
 *   controls: other parts that can be tapped, as part name to key.
 * `labels` maps part names to elements that follow the part while the player is open.
 */
export async function createStage({ product, canvas, screenCanvas, modelUrl, labels, reducedMotion, onPress }) {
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
    if (object.name in product.open || product.key.test(object.name)) {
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
  const openBy = (name) => product.open[name] ?? product.open.keys ?? product.open.shell_front;

  const texture = new THREE.CanvasTexture(screenCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  fillScreen(parts.screen.object, texture);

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
    model.position.y = now.lift;
    const span = Math.max(now.h, now.w / camera.aspect);
    camera.position.z = span / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    placeLabels();
  };

  // Drag to turn, tap to press
  const raycaster = new THREE.Raycaster();
  const keyAt = (event) => {
    const box = canvas.getBoundingClientRect();
    const at = new THREE.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    raycaster.setFromCamera(at, camera);
    for (let object = raycaster.intersectObject(model, true)[0]?.object; object; object = object.parent) {
      if (product.key.test(object.name)) {
        return object.name.replace('key_', '');
      }
      if (object.name in product.controls) {
        return product.controls[object.name];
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
        canvas.style.cursor = keyAt(event) ? 'pointer' : '';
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
    const key = drag && drag.travel < 8 && keyAt(event);
    drag = null;
    if (key) {
      onPress(key);
    }
  });
  canvas.addEventListener('pointercancel', () => {
    drag = null;
  });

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
      dirty = true;
    },
    setColour(name) {
      for (const [material, colour] of Object.entries(product.colours[name])) {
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
    /** Light keys up: key name to colour, or null for off. Colours are drawn as given, like an LED. */
    setLights(lights) {
      for (const [key, colour] of Object.entries(lights)) {
        const part = parts[`key_${key}`];
        if (part && part.light !== colour) {
          part.light = colour;
          lightUp(part, colour);
          dirty = true;
        }
      }
    },
    /** Lean the model on top of its pose, in radians. */
    lean(x) {
      turn.x = x;
    },
    screenChanged() {
      texture.needsUpdate = true;
      dirty = true;
    },
  };
}

/** Swap the materials of a key for its light, and back. */
function lightUp(part, colour) {
  part.object.traverse((mesh) => {
    if (!mesh.isMesh) {
      return;
    }
    mesh.userData.unlit ??= mesh.material;
    mesh.userData.lit ??= new THREE.MeshStandardMaterial({ roughness: 0.4, emissiveIntensity: 0.4 });
    mesh.material = colour ? mesh.userData.lit : mesh.userData.unlit;
    if (colour) {
      mesh.material.color.set(colour);
      mesh.material.emissive.set(colour);
    }
  });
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
