// Records the demo tunes and covers into static/music-player/. Needs Playwright with Chromium, and ffmpeg.
//   node tools/music-player-tunes/record.cjs
const { execFileSync } = require('node:child_process');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { basename, join } = require('node:path');
const { chromium } = require('playwright');

const COVER = 288; // pixels, a whole multiple of 36 and 72
const out = join(__dirname, '../../static/music-player');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route('https://tunes.test/**', (route) => {
    const file = basename(new URL(route.request().url()).pathname);
    return file ? route.fulfill({ path: join(__dirname, file), contentType: 'text/javascript' }) : route.fulfill({ body: '', contentType: 'text/html' });
  });
  await page.goto('https://tunes.test/');
  const { albums, tunes } = await page.evaluate(async () => {
    const { ALBUMS, TUNES } = await import('/tunes.js');
    return { albums: ALBUMS, tunes: TUNES };
  });
  for (const album of albums) {
    const folder = join(out, album.id);
    mkdirSync(folder, { recursive: true });
    const cover = await page.evaluate(async ({ id, size }) => {
      const { COVERS } = await import('/covers.js');
      const small = Object.assign(document.createElement('canvas'), { width: 36, height: 36 });
      COVERS[id](small.getContext('2d'));
      const large = Object.assign(document.createElement('canvas'), { width: size, height: size });
      const ctx = large.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, size, size);
      return large.toDataURL('image/jpeg', 0.92).split(',')[1];
    }, { id: album.id, size: COVER });
    writeFileSync(join(folder, 'cover.jpg'), Buffer.from(cover, 'base64'));

    for (const [index, tune] of tunes.filter((one) => one.album === album.id).entries()) {
      const samples = await page.evaluate(async (one) => {
        const { render } = await import('/synth.js');
        const [left, right] = await render(one);
        const both = new Float32Array(left.length * 2);
        left.forEach((value, i) => both.set([value, right[i]], i * 2));
        const url = await new Promise((done) => {
          const reader = new FileReader();
          reader.onload = () => done(reader.result);
          reader.readAsDataURL(new Blob([both]));
        });
        return url.split(',')[1];
      }, tune);
      const file = join(folder, `${index + 1}.opus`);
      const tags = { title: tune.title, artist: 'chilichip', album: album.title, track: index + 1 };
      execFileSync('ffmpeg', [
        '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000',
        '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'constrained', ...Object.entries(tags).flatMap(([name, value]) => ['-metadata', `${name}=${value}`]), file,
      ], { input: Buffer.from(samples, 'base64') });
      console.log(file, `${Math.round(readFileSync(file).length / 1024)} KB`);
    }
  }
  await browser.close();
})();
