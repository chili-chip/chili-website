// Render still images of the console web model with headless Chromium:
// the fallback for devices without WebGL and the first paint of the console page.
//
//   npm run model:posters
//
// Writes assets/img/console/poster-assembled.png and poster-exploded.png
// (transparent background; Hugo converts them to WebP/AVIF when a page uses them).
// Needs Playwright's Chromium: `npx playwright install chromium`, or set
// CHROMIUM_PATH to an installed Chromium.
import { mkdir, readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { chromium } from 'playwright';

const ROOT = new URL('../../', import.meta.url);
const OUT = new URL('assets/img/console/', ROOT);
const ORIGIN = 'http://console.local';
const SHOTS = [
  { name: 'poster-assembled', explode: 0 },
  { name: 'poster-exploded', explode: 1 },
];
const TYPES = { '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.html': 'text/html' };

/** URL path on the fake origin -> file in the repo. */
function fileFor(path) {
  if (path === '/') return new URL('scripts/console-model/posters.html', ROOT);
  if (path.startsWith('/three/')) return new URL(`node_modules/three/${path.slice(7)}`, ROOT);
  if (path.startsWith('/js/')) return new URL(`assets/js/${path.slice(4)}`, ROOT);
  if (path.startsWith('/models/')) return new URL(`static${path}`, ROOT);
  return null;
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
await page.route(`${ORIGIN}/**`, async (route) => {
  const path = new URL(route.request().url()).pathname;
  const file = fileFor(path);
  if (!file || file.pathname.includes('..')) return route.fulfill({ status: 404 });
  try {
    const body = await readFile(file);
    return route.fulfill({ body, contentType: TYPES[extname(file.pathname)] ?? 'application/octet-stream' });
  } catch {
    return route.fulfill({ status: 404 });
  }
});

await page.goto(`${ORIGIN}/`);
await page.waitForFunction(() => window.posterReady === true || window.posterError, null, { timeout: 60000 });
const failure = await page.evaluate(() => window.posterError);
if (failure) throw new Error(failure);

for (const shot of SHOTS) {
  await page.evaluate((amount) => window.renderPoster(amount), shot.explode);
  const path = new URL(`${shot.name}.png`, OUT).pathname;
  await page.locator('canvas').screenshot({ path, omitBackground: true });
  console.log(`wrote ${path}`);
}
await browser.close();
if (errors.length) {
  throw new Error(`Console errors:\n${errors.join('\n')}`);
}
