// Build the web model of the console from a vgc-zero-hardware release tag.
//
//   npm run model:build -- v3.0.0
//
// Reads vgc-zero.glb (the KiCad export) and vgc-zero.kicad_pcb at that tag,
// names one node per module (see modules.mjs), compresses the meshes and writes
// static/models/console.glb and static/models/console.json.
// Only tags: the page must never show an unreleased board.
import { writeFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, join, prune, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { BOARD, REQUIRED_MODULES, nodeNames, parseFootprints } from './modules.mjs';

const REPO = 'chili-chip/vgc-zero-hardware';
const OUT = new URL('../../static/models/', import.meta.url);

const tag = process.argv[2];
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '')) {
  console.error('Usage: npm run model:build -- <release tag, e.g. v3.0.0>');
  process.exit(1);
}

async function fetchAtTag(path) {
  const url = `https://raw.githubusercontent.com/${REPO}/${tag}/${path}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

const [glb, pcb] = await Promise.all([
  fetchAtTag('vgc-zero.glb'),
  fetchAtTag('vgc-zero.kicad_pcb'),
]);
const names = nodeNames(parseFootprints(new TextDecoder().decode(pcb)));

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.readBinary(glb);
const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];

// KiCad writes one root node with one child per footprint (named by reference)
// and the bare PCB. Name the modules and gather everything else under `board`.
const [top] = scene.listChildren();
top.setName('console');
const board = doc.createNode(BOARD);
for (const child of top.listChildren()) {
  const name = names.get(child.getName());
  if (name) {
    child.setName(name);
  } else {
    top.removeChild(child);
    board.addChild(child);
  }
}
top.addChild(board);

// Inner KiCad names (=>[0:1:1:3]) only cost bytes
const kept = new Set(['console', BOARD, ...REQUIRED_MODULES]);
for (const node of doc.getRoot().listNodes()) {
  if (!kept.has(node.getName())) node.setName('');
}
for (const mesh of doc.getRoot().listMeshes()) mesh.setName('');

// The page uses flat shading, which needs no normals and suits CAD parts. Without
// them weld can merge vertices along hard edges and the simplifier works far better.
for (const mesh of doc.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    primitive.getAttribute('NORMAL')?.dispose();
  }
}

const before = glb.byteLength;
await doc.transform(
  dedup(),
  join({ keepNamed: false }),
  weld(),
  // KiCad models are far denser than a phone screen needs. error is a share of
  // each mesh's size, so small parts lose little.
  simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: 0.002 }),
  prune(),
  quantize(),
);
doc.createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const out = await io.writeBinary(doc);

const modules = {};
for (const [ref, name] of names) modules[name] = ref;
const manifest = {
  tag,
  source: `https://github.com/${REPO}/tree/${tag}`,
  bytes: out.byteLength,
  modules,
};
await writeFile(new URL('console.glb', OUT), out);
await writeFile(new URL('console.json', OUT), `${JSON.stringify(manifest, null, 2)}\n`);

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`${REPO} ${tag}`);
console.log(`KiCad export ${kb(before)} -> console.glb ${kb(out.byteLength)}`);
console.log(`meshes ${doc.getRoot().listMeshes().length}, materials ${doc.getRoot().listMaterials().length}`);
for (const [name, ref] of Object.entries(modules)) console.log(`  ${name.padEnd(16)} ${ref}`);
