// The console's real OS and games in the page. Each is the WebAssembly build from chili-chip/32blit-sdk
// (see docs/guides/web-console.md there) and runs as its own module: the OS waits while a game runs,
// and the game is dropped when it quits, as on the console. scripts/console-web/build.sh makes the files.
import { Power } from './power.js';
import { FORMAT, PANEL, fit, toRgba } from './screen.js';

/** Console buttons to the keys the SDK's web build reads from Module.VirtualKeys. Start is MENU, Select is HOME. */
const VIRTUAL_KEYS = { left: 'a', right: 'd', up: 'w', down: 's', a: 'z', b: 'x', x: 'c', y: 'v', start: '2', select: '1' };
const SETTINGS_KEY = 'chilichip-console-settings';
const DEFAULT_SETTINGS = { brightness: 15, volume: 60, sleep_timeout: 0 };

/**
 * `base` is the folder with games.json, the OS and the games. `screen` is a 320 x 240 canvas.
 * `onFrame()` runs after the screen changed, `onPower(on)` when the console sleeps or wakes.
 */
export async function createConsole({ base, screen, onFrame = () => {}, onPower = () => {} }) {
  base = new URL(base, document.baseURI).href;
  const games = await (await fetch(`${base}games.json`)).json();
  const stubs = await Promise.all(games.map(async ({ file }) => new Uint8Array(await (await fetch(`${base}games/${file}`)).arrayBuffer())));
  const panel = screen.getContext('2d');
  const small = document.createElement('canvas');
  const smallContext = small.getContext('2d');
  let image = null;
  let settings = readSettings();
  const held = new Set();
  const hidden = new Set(); // held since waking: the OS doesn't see them until they go up, as on the console
  const power = new Power();
  let os = null; // the running OS module, paused while a game runs
  let game = null;
  let starting = null;
  let screenOn = true;
  let quiet = false;

  // Browsers start sound only inside a tap or key handler (Safari only on the finger going up), and SDL makes
  // its AudioContext when a module starts, so wake every module's sound on each one. A call can stop it too.
  const resumeSound = () => {
    if (quiet) {
      return;
    }
    for (const module of [os, game]) {
      const context = module?.SDL2?.audioContext;
      if (context && context.state !== 'running') {
        context.resume();
      }
    }
  };
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, resumeSound, { capture: true, passive: true });
  }
  // iOS mutes Web Audio with the silent switch unless the page plays like a media app
  if (navigator.audioSession) {
    navigator.audioSession.type = 'playback';
  }

  const keysFor = () => Object.fromEntries([...held].filter((name) => !hidden.has(name)).map((name) => [VIRTUAL_KEYS[name], true]));
  const active = () => game ?? os;

  /** Start the OS or a game. The FS gets the game files before main() runs. */
  const start = async (name, extra = {}) => {
    const { default: create } = await import(/* webpackIgnore: true */ `${base}${name}.mjs`);
    const module = {
      canvas: document.createElement('canvas'), // SDL draws here too, unseen; the page reads the framebuffer
      locateFile: () => `${base}${name}.wasm`,
      print: () => {},
      printErr: () => {},
      VirtualKeys: keysFor(),
      settings,
      onSettings: (next) => {
        settings = next;
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      },
      preRun: [
        (m) => {
          // SDL must not take the page's keys, and no WebGL context for an unseen window
          m.ENV.SDL_EMSCRIPTEN_KEYBOARD_ELEMENT = '#no-keyboard';
          m.ENV.SDL_RENDER_DRIVER = 'software';
          // saves stay in this browser, as the SDK's own web page does it
          m.FS.mkdir('/libsdl');
          m.FS.mount(m.IDBFS, {}, '/libsdl');
          m.addRunDependency('saves');
          m.FS.syncfs(true, () => m.removeRunDependency('saves'));
          extra.files?.(m.FS);
        },
      ],
      ...extra.hooks,
    };
    // SDL names the page after the game when it opens its window: keep the page's own title
    const title = document.title;
    const started = await create(module);
    document.title = title;
    return started;
  };

  const bootOs = async () => {
    os = await start('vgc-os', {
      files: (fs) => games.forEach(({ file }, i) => fs.writeFile(`/${file}`, stubs[i])),
      hooks: { onLaunch: (path) => launch(path) },
    });
  };

  const launch = (path) => {
    const entry = games.find(({ file }) => path.endsWith(file));
    if (!entry || game || starting) {
      return false;
    }
    starting = start(entry.module, { hooks: { onQuit: () => quit() } })
      .then((module) => {
        game = module;
      })
      .finally(() => {
        starting = null;
      });
    return true; // the OS pauses until the game quits
  };

  const quit = () => {
    game = null;
    if (os) {
      os.VirtualKeys = keysFor();
    }
    // the game may have saved: read the saves again before the OS writes its own
    os?.FS.syncfs(true, () => os?._blit_web_resume());
  };

  const sleep = () => {
    // the console resets into sleep: nothing keeps running
    game?._blit_web_stop();
    os?._blit_web_stop();
    game = os = null;
    screenOn = false;
    panel.fillStyle = '#000';
    panel.fillRect(0, 0, PANEL.width, PANEL.height);
    onFrame();
    onPower(false);
  };

  const wake = () => {
    held.forEach((name) => hidden.add(name));
    screenOn = true;
    onPower(true);
    bootOs();
  };

  const draw = () => {
    const module = active();
    if (!module || !screenOn) {
      return;
    }
    const heap = module.HEAPU8;
    const info = module.HEAPU32.subarray(module._blit_web_screen() >> 2, (module._blit_web_screen() >> 2) + 5);
    const [data, width, height, format, palette] = info;
    if (!data || !width) {
      return;
    }
    if (!image || image.width !== width || image.height !== height) {
      small.width = width;
      small.height = height;
      image = smallContext.createImageData(width, height);
    }
    toRgba(heap, data, width * height, format, palette, image.data);
    smallContext.putImageData(image, 0, 0);
    const box = fit(width, height);
    panel.imageSmoothingEnabled = false;
    panel.fillStyle = '#000';
    panel.fillRect(0, 0, PANEL.width, PANEL.height);
    panel.drawImage(small, box.x, box.y, box.width, box.height);
    // the backlight: 0 is dim, not off
    const level = 0.3 + (0.7 * settings.brightness) / 15;
    if (level < 1) {
      panel.fillStyle = `rgba(0, 0, 0, ${1 - level})`;
      panel.fillRect(0, 0, PANEL.width, PANEL.height);
    }
    onFrame();
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    const change = power.update(now, held.has('start'));
    if (change === 'sleep') {
      sleep();
    } else if (change === 'wake') {
      wake();
    }
    draw();
  };

  await bootOs();
  requestAnimationFrame(frame);

  return {
    games,
    /** Press or let go of a console button: up, down, left, right, a, b, x, y, start or select. */
    hold(name, down) {
      if (!(name in VIRTUAL_KEYS)) {
        return;
      }
      if (down) {
        held.add(name);
      } else {
        held.delete(name);
        hidden.delete(name);
      }
      const module = active();
      if (module && !power.asleep) {
        module.VirtualKeys = keysFor();
      }
    },
    get asleep() {
      return power.asleep;
    },
    /** Silence the console, for a page where something else plays too. */
    mute(on) {
      quiet = on;
      for (const module of [os, game]) {
        const context = module?.SDL2?.audioContext;
        if (context && on) {
          context.suspend();
        }
      }
      resumeSound();
    },
  };
}

function readSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export { FORMAT, PANEL };
