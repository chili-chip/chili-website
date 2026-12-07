// Checks the committed web model, so a bad rebuild fails CI before the page breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { REQUIRED_MODULES, BOARD } from './modules.mjs';

const MODEL = new URL('../../static/models/console.glb', import.meta.url);
const MANIFEST = new URL('../../static/models/console.json', import.meta.url);
/** Hero budget from the plan (chili-website #122). */
const MAX_BYTES = 600 * 1024;

async function readModel() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  return io.read(MODEL.pathname);
}

test('the model has one node per module and the board', async () => {
  const doc = await readModel();
  const names = doc.getRoot().listNodes().map((node) => node.getName());
  for (const name of [...REQUIRED_MODULES, BOARD]) {
    assert.equal(names.filter((n) => n === name).length, 1, `${name} must appear once`);
  }
});

test('every module node holds geometry', async () => {
  const doc = await readModel();
  for (const node of doc.getRoot().listNodes()) {
    if (![...REQUIRED_MODULES, BOARD].includes(node.getName())) {
      continue;
    }
    let meshes = 0;
    node.traverse((child) => {
      if (child.getMesh()) meshes++;
    });
    assert.ok(meshes > 0, `${node.getName()} has no mesh`);
  }
});

test('the model fits the hero budget', async () => {
  const { size } = await stat(MODEL);
  assert.ok(size <= MAX_BYTES, `${size} bytes is over ${MAX_BYTES}`);
});

test('the manifest names a release tag and matches the file', async () => {
  const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
  assert.match(manifest.tag, /^v\d+\.\d+\.\d+$/);
  assert.equal(manifest.bytes, (await stat(MODEL)).size);
  assert.deepEqual(Object.keys(manifest.modules).sort(), [...REQUIRED_MODULES].sort());
});
