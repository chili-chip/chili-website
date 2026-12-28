// Pictures for the 3D devices on the landing page.
//
//   npm run home:screens   what the console and the music player show before someone uses them:
//                          static/home/console-screen.webp, clips of our games (content/games/*/featured.gif)
//                          static/home/player-screen.webp, the player's real firmware playing its first song
//   npm run home:stills    the devices without WebGL, and until the 3D is ready: assets/img/home/*.png.
//                          Needs the site on http://localhost:1313 (npm run dev).
//
// Needs Playwright's Chromium: `npx playwright install chromium`, or set CHROMIUM_PATH to an installed one.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createDemo } from '../../assets/js/music-player/demo.js';

const ROOT = new URL('../../', import.meta.url);
const SITE = process.env.SITE_URL || 'http://localhost:1313/';
const FRAME = 128;
/** Game, first frame of its GIF, and how many to take. */
const CLIPS = [
  { game: 'chili-rush', from: 60, count: 30 },
  { game: 'tetris', from: 120, count: 24 },
  { game: 'space-fighter', from: 0, count: 16 },
  { game: 'chili-city', from: 100, count: 12 },
];
const GIF_STEP = 2;
const PLAYER_FRAMES = 24;
const DEVICES = ['console', 'sequencer', 'player'];

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  await (process.argv[2] === 'stills' ? stills() : screens());
} finally {
  await browser.close();
}

async function screens() {
  await mkdir(new URL('static/home/', ROOT), { recursive: true });
  const page = await browser.newPage();
  // ImageDecoder is only there on a secure origin, and localhost counts as one
  await page.route('http://localhost/', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto('http://localhost/');

  const clips = await Promise.all(CLIPS.map(async ({ game, ...clip }) => ({
    ...clip,
    gif: (await readFile(new URL(`content/games/${game}/featured.gif`, ROOT))).toString('base64'),
  })));
  await save('static/home/console-screen.webp', await page.evaluate(drawClips, { clips, size: FRAME, step: GIF_STEP }));
  await save('static/home/player-screen.webp', await page.evaluate(drawFrames, { frames: await playerFrames(), size: FRAME }));
}

/** The player's screen once a second, as base64 RGBA. */
async function playerFrames() {
  const load = async (path) => new Uint8Array(await readFile(new URL(`static/music-player/${path}`, ROOT)));
  const wasmBinary = await readFile(new URL('assets/js/music-player/firmware/chili-jam.wasm', ROOT));
  let now = 0;
  performance.now = () => now; // the firmware's clock
  let jam;
  const wait = async (ms) => {
    for (const end = now + ms; now < end; now += 10) {
      jam?.tick();
      jam?.render(480);
    }
  };
  const demo = await createDemo({ load, wait, module: { wasmBinary } });
  jam = demo.jam;
  await wait(300);
  await demo.press('play');
  await wait(3000);
  const image = { data: new Uint8ClampedArray(FRAME * FRAME * 4) };
  const frames = [];
  for (let i = 0; i < PLAYER_FRAMES; i++) {
    await wait(1000);
    jam.paint(image);
    frames.push(Buffer.from(image.data).toString('base64'));
  }
  return frames;
}

async function stills() {
  await mkdir(new URL('assets/img/home/', ROOT), { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 }, deviceScaleFactor: 1.2, reducedMotion: 'reduce' });
  await page.goto(SITE);
  await page.waitForSelector('[data-home].is-live');
  for (const device of DEVICES) {
    // Only this device, in the middle of an empty page
    await page.evaluate((css) => {
      const style = document.querySelector('#still') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'still' }));
      style.textContent = css;
    }, `
      html, body, .hm, .hm * { background: none !important; }
      header, footer, .cc-consent, .hm-stage ~ * { display: none !important; }
      .hm-stage section { position: fixed !important; inset: 0; min-height: 0 !important; visibility: hidden; }
      .hm-slot { position: fixed !important; inset: 9000px auto auto 0 !important; }
      .hm-slot[data-pose="hero"][data-slot="${device}"] { inset: 200px auto auto 200px !important; width: 600px !important; height: 600px !important; }
    `);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: new URL(`assets/img/home/${device}.png`, ROOT).pathname, omitBackground: true });
    console.log(`wrote assets/img/home/${device}.png`);
  }
}

async function save(path, dataUrl) {
  const data = Buffer.from(dataUrl.split(',')[1], 'base64');
  await writeFile(new URL(path, ROOT), data);
  console.log(`wrote ${path}, ${Math.round(data.length / 1024)} KB`);
}

// ---- in the browser

async function drawClips({ clips, size, step }) {
  const canvas = document.createElement('canvas');
  canvas.width = size * clips.reduce((sum, { count }) => sum + count, 0);
  canvas.height = size;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  let x = 0;
  for (const { gif, from, count } of clips) {
    const decoder = new ImageDecoder({ data: Uint8Array.from(atob(gif), (char) => char.charCodeAt(0)), type: 'image/gif' });
    for (let i = 0; i < count; i++, x += size) {
      const { image } = await decoder.decode({ frameIndex: from + i * step });
      const side = Math.min(image.displayWidth, image.displayHeight); // some GIFs have black bars
      context.drawImage(image, (image.displayWidth - side) / 2, 0, side, side, x, 0, size, size);
      image.close();
    }
  }
  return canvas.toDataURL('image/webp', 1); // 1 is lossless
}

function drawFrames({ frames, size }) {
  const canvas = document.createElement('canvas');
  canvas.width = size * frames.length;
  canvas.height = size;
  const context = canvas.getContext('2d');
  frames.forEach((frame, i) => {
    const data = Uint8ClampedArray.from(atob(frame), (char) => char.charCodeAt(0));
    context.putImageData(new ImageData(data, size, size), i * size, 0);
  });
  return canvas.toDataURL('image/webp', 1); // 1 is lossless
}
