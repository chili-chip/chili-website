// Make the console page's 3D model from the case design in scene.js, with headless Chromium:
//
//   npm run case:build
//
// Writes static/models/console-case.glb, in metres, with the nodes assets/js/console/model.js uses:
// shell_front, screen, display, key_up, key_down, key_left, key_right, key_a, key_b, key_x, key_y, key_start,
// key_select, pads, board (pcb and one node per part, U1, C3, ...), battery, speaker, shell_back and screws.
// The board comes from scripts/console-case/board.glb (board.mjs). Needs Playwright's Chromium, or CHROMIUM_PATH.
import { readFile, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, join, prune, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { chromium } from 'playwright';

const ROOT = new URL('../../', import.meta.url);
const OUT = new URL('static/models/console-case.glb', ROOT);
const ORIGIN = 'http://case.local';
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary' };

function fileFor(path) {
  if (path === '/') return new URL('scripts/console-case/export.html', ROOT);
  if (path.startsWith('/three/')) return new URL(`node_modules/three/${path.slice(7)}`, ROOT);
  if (path === '/scene.js') return new URL('scripts/console-case/scene.js', ROOT);
  if (path === '/board.glb') return new URL('scripts/console-case/board.glb', ROOT);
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
const glb = Buffer.from(await page.evaluate(() => window.exportCase()), 'base64');
await browser.close();

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.readBinary(glb);
await doc.transform(dedup(), join({ keepNamed: true }), weld(), simplify({ simplifier: MeshoptSimplifier, error: 0.0004 }), prune(), quantize());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const out = await io.writeBinary(doc);
await writeFile(OUT, out);
console.log(`${OUT.pathname}: ${Math.round(out.byteLength / 1024)} KB`);
