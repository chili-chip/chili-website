// Checks the committed console model, so a bad rebuild fails CI before the page breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { console3d } from '../../assets/js/console/model.js';

const MODEL = new URL('../../static/models/console-case.glb', import.meta.url);
const CONTENT = new URL('../../content/console/index.md', import.meta.url);
/** Hero budget from the plan (chili-website #122), so the page stays quick on a phone. */
const MAX_BYTES = 600 * 1024;
const KEYS = ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'start', 'select'].map((key) => `key_${key}`);
const REF = /^[A-Z]+\d+$/;

async function readModel() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  return io.read(MODEL.pathname);
}

const named = (doc, name) => doc.getRoot().listNodes().filter((node) => node.getName() === name);

test('the model fits the phone budget', async () => {
  const { size } = await stat(MODEL);
  assert.ok(size <= MAX_BYTES, `${Math.round(size / 1024)} KB is over ${MAX_BYTES / 1024} KB`);
});

test('every part the page moves is in the model once', async () => {
  const doc = await readModel();
  const parts = [...Object.keys(console3d.open).filter((name) => name !== 'keys'), ...KEYS, 'pcb'];
  for (const name of parts) {
    assert.equal(named(doc, name).length, 1, `${name} must appear once`);
  }
});

test('the board has one node per electrical part, each lifting off its own side', async () => {
  const doc = await readModel();
  const [board] = named(doc, 'board');
  const refs = board.listChildren().filter((node) => REF.test(node.getName()));
  assert.ok(refs.length >= 60, `only ${refs.length} parts`);
  for (const node of refs) {
    const { open } = node.getExtras();
    const front = node.getTranslation()[2] > -0.8; // mm: the back parts sit 1.6 mm behind the front
    assert.equal(typeof open, 'number', `${node.getName()} has no open distance`);
    assert.equal(Math.sign(open), front ? 1 : -1, `${node.getName()} opens to the wrong side`);
  }
});

test('every label on the page points at a part in the model', async () => {
  const doc = await readModel();
  const labels = [...(await readFile(CONTENT, 'utf8')).matchAll(/^ {2}- part: "([^"]+)"/gm)].map(([, part]) => part);
  assert.ok(labels.length > 0);
  for (const part of labels) {
    assert.equal(named(doc, part).length, 1, `label ${part} has no part`);
  }
});
