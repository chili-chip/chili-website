// Make the board of the console page's 3D model from the KiCad design, with headless Chromium:
//
//   npm run board:build -- path/to/chilichip-console.glb
//
// The GLB is KiCad's 3D export of chilichip-console-hardware (see the README, "Console page").
// Writes scripts/console-case/board.glb, in mm: one node per part, named by its reference (U1, C3, ...),
// and `pcb`, the bare board with its copper, mask and silk baked into a texture. export.mjs builds the
// case round it. Needs Playwright's Chromium, or CHROMIUM_PATH.
import { readFile, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, join, prune, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { chromium } from 'playwright';

const ROOT = new URL('../../', import.meta.url);
const OUT = new URL('scripts/console-case/board.glb', ROOT);
const ORIGIN = 'http://board.local';
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary' };

const input = process.argv[2];
if (!input?.endsWith('.glb')) {
  console.error('Usage: npm run board:build -- <KiCad GLB export of chilichip-console-hardware>');
  process.exit(1);
}

function fileFor(path) {
  if (path === '/') return new URL('scripts/console-case/board.html', ROOT);
  if (path === '/kicad.glb') return new URL(`file://${new URL(input, `file://${process.cwd()}/`).pathname}`);
  if (path.startsWith('/three/')) return new URL(`node_modules/three/${path.slice(7)}`, ROOT);
  return null;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.route(`${ORIGIN}/**`, async (route) => {
  const file = fileFor(new URL(route.request().url()).pathname);
  if (!file) return route.fulfill({ status: 404 });
  return route.fulfill({ body: await readFile(file), contentType: TYPES[extname(file.pathname)] });
});
await page.goto(`${ORIGIN}/`);
await page.waitForFunction(() => window.ready || false, null, { timeout: 30000 }).catch(() => {});
if (errors.length) throw new Error(errors.join('\n'));
const { glb, atlas } = await page.evaluate(() => window.buildBoard());
await browser.close();

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.readBinary(Buffer.from(glb, 'base64'));
doc.getRoot().listTextures()[0].setImage(Buffer.from(atlas, 'base64')).setMimeType('image/jpeg');
// Without normals the shapes weld and simplify much further, and three.js shades them flat, like CAD
for (const mesh of doc.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) primitive.setAttribute('NORMAL', null);
}
await doc.transform(dedup(), join({ keepNamed: true }), weld(), simplify({ simplifier: MeshoptSimplifier, error: 0.004 }), prune(), quantize());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const out = await io.writeBinary(doc);
await writeFile(OUT, out);
console.log(`${OUT.pathname}: ${Math.round(out.byteLength / 1024)} KB`);
