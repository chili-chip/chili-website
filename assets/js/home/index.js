// The landing page: the three devices in 3D. The sequencer's firmware is small, so it runs from the start, without
// sound. The console and the music player show recorded pictures, and load their real software when they are used.
import { PANEL, fit } from '../console/screen.js';
import { console3d } from '../console/model.js';
import { player3d } from '../music-player/model.js';
import { ChiliLoop, KEY, SAMPLE_RATE, SCREEN } from '../sequencer/firmware/loop.js';
import { Player } from '../sequencer/firmware/player.js';
import { LOOPS } from '../sequencer/loops.js';
import { sequencer3d } from '../sequencer/model.js';
import { builtInSamples } from '../sequencer/samples.js';
import { Toy } from '../sequencer/toy.js';
import { createHomeStage } from './stage.js';

const page = document.querySelector('[data-home]');
const find = (selector) => page.querySelector(selector);
const all = (selector) => [...page.querySelectorAll(selector)];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const urls = JSON.parse(page.dataset.files);

/** Turn of each device in each place, in radians. */
const POSES = {
  console: { hero: { x: 0.1, y: -0.42, z: 0.12 }, chapter: { x: 0.06, y: -0.5, z: 0.1 }, size: { x: 0.06, y: -0.25, z: 0 } },
  sequencer: { hero: { x: 0.12, y: 0.4, z: -0.14 }, chapter: { x: 0.12, y: 0.5, z: -0.12 }, size: { x: 0.06, y: -0.25, z: 0 } },
  player: { hero: { x: 0.1, y: -0.5, z: -0.1 }, chapter: { x: 0.1, y: -0.55, z: 0.1 }, size: { x: 0.06, y: -0.25, z: 0 } },
};
/** Recorded pictures, from scripts/home/build.mjs: frames of 128 x 128 next to each other. */
const SHEET_FRAME = 128;
const CONSOLE_FRAME_MS = 90;
const PLAYER_FRAME_MS = 1000;
const SEQUENCER_KEYS = [...Array.from({ length: 16 }, (_, i) => String(i + 1)), 'play', 'write', 'track', 'shift'];
/** The toy starts at a volume for its own speaker, which is quiet for a web page. */
const VOLUME_CLICKS = 3;

let stage;
const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
const screens = {
  console: canvasOf(PANEL.width, PANEL.height),
  sequencer: canvasOf(SCREEN.width, SCREEN.height),
  player: canvasOf(SHEET_FRAME, SHEET_FRAME),
};

const devices = { console: createConsoleDevice(), sequencer: createSequencerDevice(), player: createPlayerDevice() };

/** One device makes sound at a time. */
function useDevice(name) {
  for (const [other, device] of Object.entries(devices)) {
    if (other !== name) {
      device.quiet();
    }
  }
}

function onKey(name, key, down) {
  if (down) {
    useDevice(name);
  }
  devices[name].key(key, down);
}

for (const button of all('[data-start]')) {
  button.addEventListener('click', () => {
    useDevice(button.dataset.start);
    devices[button.dataset.start].toggle();
  });
}
// The sound stops when the devices are out of view, or there would be no way to stop it
new IntersectionObserver(([entry]) => !entry.isIntersecting && useDevice(null)).observe(find('[data-view]'));

function label(name, on) {
  for (const button of all(`[data-start="${name}"]`)) {
    const text = on ? button.dataset.active : button.dataset.idle;
    if (button.textContent !== text) {
      button.textContent = text;
    }
  }
}

function busy(name, on) {
  all(`[data-start="${name}"]`).forEach((button) => button.setAttribute('aria-busy', String(on)));
}

/** Plays a sheet of recorded frames on a screen until stop() is called. */
function playSheet(name, frameMs, draw) {
  const image = new Image();
  let timer;
  image.addEventListener('load', () => {
    const count = image.width / SHEET_FRAME;
    let index = 0;
    const show = () => {
      draw(screens[name].getContext('2d'), image, index * SHEET_FRAME);
      stage?.screenChanged(name);
      index = (index + 1) % count;
    };
    show();
    if (!reducedMotion.matches) {
      timer = setInterval(show, frameMs);
    }
  });
  image.src = urls[`${name}Screen`];
  return {
    stop() {
      clearInterval(timer);
    },
  };
}

/** A device whose real software loads on first use. Keys pressed while it loads are passed on after that. */
function lazily(name, load) {
  let machine = null;
  let loading = null;
  const early = new Map();
  return {
    get machine() {
      return machine;
    },
    start() {
      if (!loading) {
        busy(name, true);
        loading = load()
          .then((loaded) => {
            machine = loaded;
            early.forEach((down, key) => machine.key(key, down));
          })
          .catch((error) => {
            console.warn(`The ${name} did not start:`, error);
            loading = null;
          })
          .finally(() => busy(name, false));
      }
      return loading;
    },
    key(key, down) {
      stage?.hold(name, key, down);
      if (machine) {
        machine.key(key, down);
      } else {
        early.set(key, down);
        this.start();
      }
    },
  };
}

function createConsoleDevice() {
  const box = fit(SHEET_FRAME, SHEET_FRAME);
  const recording = playSheet('console', CONSOLE_FRAME_MS, (context, image, x) => {
    context.imageSmoothingEnabled = false;
    context.drawImage(image, x, 0, SHEET_FRAME, SHEET_FRAME, box.x, box.y, box.width, box.height);
  });
  const software = lazily('console', async () => {
    const { createConsole } = await import(urls.consoleScript);
    const machine = await createConsole({ base: urls.consoleBase, screen: screens.console, onFrame: () => stage?.screenChanged('console') });
    recording.stop();
    label('console', true);
    return { key: (key, down) => machine.hold(key, down), mute: (on) => machine.mute(on) };
  });
  return {
    key(key, down) {
      software.machine?.mute(false);
      software.key(key, down);
    },
    toggle: () => {
      software.machine?.mute(false);
      software.start();
    },
    quiet: () => software.machine?.mute(true),
  };
}

function createPlayerDevice() {
  const recording = playSheet('player', PLAYER_FRAME_MS, (context, image, x) => context.drawImage(image, -x, 0));
  const software = lazily('player', async () => {
    const { createPlayer } = await import(urls.playerScript);
    recording.stop();
    return createPlayer({
      firmware: urls.playerFirmware,
      music: urls.playerMusic,
      screen: screens.player,
      onKey: (key, down) => stage?.hold('player', key, down),
      onScreen: () => {
        stage?.screenChanged('player');
        label('player', software.machine?.playing);
      },
    });
  });
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, () => software.machine?.resume(), true);
  }
  return {
    key: (key, down) => software.key(key, down),
    async toggle() {
      await software.start();
      software.machine?.press('play');
    },
    quiet: () => software.machine?.playing && software.machine.press('play'),
  };
}

function createSequencerDevice() {
  const context = screens.sequencer.getContext('2d');
  const image = context.createImageData(SCREEN.width, SCREEN.height);
  let loop = null;
  let audio = null;
  let lastScreen = '';
  let last = performance.now();

  const ready = ChiliLoop.create({ locateFile: () => urls.sequencerFirmware }).then((created) => {
    loop = created;
    loop.status(100, true); // on USB it never switches itself off
    const toy = new Toy(loop);
    toy.turnUp(VOLUME_CLICKS);
    builtInSamples().forEach((sample, slot) => loop.loadSample(slot, sample));
    toy.load(LOOPS.bus);
    toy.select(0);
    if (!reducedMotion.matches) {
      loop.press(KEY.PLAY);
    }
    frame(performance.now());
  });
  ready.catch((error) => console.warn('The sequencer is not available:', error));

  /** The first use turns the sound on. Until then the loop runs silently. */
  const startAudio = () => {
    if (!audio) {
      audio = new Player(loop);
      audio.ready.catch((error) => console.warn('No sound:', error));
    }
    audio.resume();
  };
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, () => audio?.resume(), true);
  }

  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!audio) {
      loop.render(Math.round((Math.min(100, Math.max(0, now - last)) / 1000) * SAMPLE_RATE));
    }
    last = now;
    loop.tick(now);
    const pixels = loop.screen();
    const content = pixels.join('');
    if (content !== lastScreen) {
      lastScreen = content;
      pixels.forEach((on, i) => image.data.set(on ? [232, 244, 255, 255] : [5, 6, 10, 255], i * 4));
      context.putImageData(image, 0, 0);
      stage?.screenChanged('sequencer');
    }
    stage?.setLights('sequencer', Object.fromEntries(loop.lights().map((light, i) => [SEQUENCER_KEYS[i], colourOf(light)])));
    label('sequencer', Boolean(audio) && loop.playing);
  };

  return {
    key(key, down) {
      stage?.hold('sequencer', key, down);
      if (loop) {
        startAudio();
        loop.key(SEQUENCER_KEYS.indexOf(key), down);
      }
    },
    toggle() {
      if (!loop) {
        return;
      }
      const silent = !audio;
      startAudio();
      loop.power(true);
      if (!silent || !loop.playing) {
        loop.press(KEY.PLAY);
      }
    },
    quiet() {
      if (audio && loop.playing) {
        loop.press(KEY.PLAY);
      }
    },
  };
}

function colourOf([r, g, b]) {
  return r + g + b ? `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}` : null;
}

const slotsOf = (name) => all(`[data-slot="${name}"]`).map((element) => ({ element, pose: POSES[name][element.dataset.pose] }));

try {
  stage = await createHomeStage({
    canvas: find('[data-view] canvas'),
    reducedMotion,
    onKey,
    devices: [
      { name: 'console', modelUrl: urls.consoleModel, product: console3d, screen: screens.console, slots: slotsOf('console') },
      { name: 'sequencer', modelUrl: urls.sequencerModel, product: sequencer3d, colour: sequencer3d.colours.bone, screen: screens.sequencer, slots: slotsOf('sequencer') },
      { name: 'player', modelUrl: urls.playerModel, product: player3d, colour: player3d.colours.leaf, screen: screens.player, slots: slotsOf('player') },
    ],
  });
  page.classList.add('is-live');
} catch (error) {
  console.warn('The 3D models are not available:', error); // the pictures stay
}
