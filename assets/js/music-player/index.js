// The music player page: a virtual player in 3D that runs the real firmware, and the card calculator.
import { fullView } from '../product-page/play.js';
import { followScroll } from '../product-page/scroll.js';
import { createStage } from '../product-page/stage.js';
import { createDemo } from './demo.js';
import { SCREEN_SIZE } from './firmware/jam.js';
import { Speaker } from './firmware/speaker.js';
import { player3d } from './model.js';

const WHEEL_REPEAT_MS = 130;

const page = document.querySelector('[data-music-player]');
const find = (selector) => page.querySelector(selector);
const all = (selector) => [...page.querySelectorAll(selector)];

cardCalculator();
void virtualPlayer().catch((error) => console.warn('The virtual player is not available:', error)); // the picture stays

async function virtualPlayer() {
  const view = find('[data-stage]');
  const screen = Object.assign(document.createElement('canvas'), { width: SCREEN_SIZE, height: SCREEN_SIZE });
  let stage;
  const demoReady = createDemo({
    load,
    module: { locateFile: () => page.dataset.firmware },
    onKey: (name, down) => (name === 'select' ? stage.pushWheel(down) : stage.hold(name, down)),
    onWheel: (steps) => stage.turnWheel(-steps),
    onSwitch: showSwitch,
  });
  const canvas = view.querySelector('canvas');
  const stageReady = createStage({
    product: player3d,
    canvas,
    screenCanvas: screen,
    modelUrl: view.dataset.model,
    labels: Object.fromEntries(all('[data-label]').map((label) => [label.dataset.label, label])),
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
    onKey: (name, down) => {
      startSound();
      demo.key(name, down);
    },
    onWheel: (clicks) => {
      startSound();
      demo.wheel(-clicks); // up is positive on the stage, clockwise in the firmware
    },
    onWheelPush: (down) => {
      startSound();
      demo.key('select', down);
    },
    onSlide: () => demo.turn('lock', !demo.switches.lock),
  });
  /** Only once the player is used: on an iPhone it stops the music of other apps. */
  let speaker;
  function startSound() {
    if (!speaker) {
      speaker = new Speaker(demo.jam);
      speaker.ready.catch((error) => console.warn('No sound:', error));
    }
  }
  const demo = await demoReady;
  stage = await stageReady;
  const { jam } = demo;
  page.classList.add('is-live');

  for (const control of all('[data-press], [data-wheel], [data-switch], [data-sync]')) {
    for (const event of ['pointerdown', 'click']) {
      control.addEventListener(event, startSound);
    }
  }
  // Safari only starts sound right inside these events, and a touch counts when the finger goes up
  for (const event of ['pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(event, () => speaker?.resume(), true);
  }

  // ---- the page's own buttons
  for (const button of all('[data-press]')) {
    holdable(button, (down) => demo.key(button.dataset.press, down), () => demo.press(button.dataset.press));
  }
  for (const button of all('[data-wheel]')) {
    const turn = () => demo.wheel(Number(button.dataset.wheel));
    let timer;
    holdable(button, (down) => {
      clearInterval(timer);
      if (down) {
        turn();
        timer = setInterval(turn, WHEEL_REPEAT_MS);
      }
    }, turn);
  }
  for (const button of all('[data-switch]')) {
    button.addEventListener('click', () => demo.turn(button.dataset.switch, !demo.switches[button.dataset.switch]));
  }
  function showSwitch(name, on) {
    const button = find(`[data-switch="${name}"]`);
    if (button.dataset.on) {
      button.textContent = on ? button.dataset.on : button.dataset.off;
    } else {
      button.setAttribute('aria-pressed', String(on));
    }
    if (name === 'lock') {
      stage.slide('hold', on);
    }
  }

  const syncButton = find('[data-sync]');
  syncButton.addEventListener('click', () => whileBusy(syncButton, demo.sync));
  const addButton = find('[data-add-music]');
  const files = find('[data-files]');
  const added = find('[data-added]');
  addButton.addEventListener('click', () => files.click());
  files.addEventListener('change', () => whileBusy(addButton, async () => {
    added.textContent = 'Copying…';
    try {
      const count = await demo.addMusic([...files.files]);
      added.textContent = count ? `${count === 1 ? '1 song is' : `${count} songs are`} on the player. Look under Songs.` : 'No new songs. The player takes MP3, FLAC and Opus files.';
    } catch (error) {
      console.warn(error);
      added.textContent = 'That did not work. Press Back on the player and try again.';
    }
    files.value = '';
  }));

  const dialog = find('[data-full]');
  fullView({
    dialog,
    canvas,
    buttons: all('[data-open-full]'),
    onChange: (open) => stage.setPose(open ? 'full' : view.dataset.pose),
  });

  for (const input of all('[name="colour"]')) {
    const choose = () => {
      if (input.checked) {
        view.dataset.colour = dialog.dataset.colour = input.value;
        stage.setColour(input.value);
      }
    };
    input.addEventListener('change', choose);
    choose(); // the browser may restore an earlier choice
  }

  followScroll(all('[data-step]'), (pose) => {
    view.dataset.pose = pose;
    stage.setPose(pose);
    if (!jam.light) {
      void demo.press('back'); // only wakes the screen; a sleeping player sleeps on
    }
  });

  // ---- every frame
  const ctx = screen.getContext('2d');
  const image = ctx.createImageData(SCREEN_SIZE, SCREEN_SIZE);
  const status = find('[data-status]');
  let lit = true;
  const frame = () => {
    requestAnimationFrame(frame);
    jam.tick();
    if (jam.paint(image)) {
      ctx.putImageData(image, 0, 0);
      stage.screenChanged();
    }
    if (jam.light !== lit) {
      lit = jam.light;
      stage.setBacklight(lit);
    }
    const { playing } = jam;
    const text = playing ? `Playing ${jam.title}` : 'Paused';
    if (status.textContent !== text) {
      status.textContent = text;
      for (const button of all('[data-play-label]')) {
        button.textContent = playing ? 'Pause' : button.dataset.playLabel;
      }
    }
  };
  frame();
}

async function load(path) {
  const response = await fetch(page.dataset.music + path);
  if (!response.ok) {
    throw new Error(`${path}: ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/** Goes down and up with a finger or the mouse. A click from a keyboard or screen reader is a short press. */
function holdable(button, hold, tap) {
  let held = false;
  const release = () => {
    if (held) {
      held = false;
      hold(false);
    }
  };
  button.addEventListener('pointerdown', (event) => {
    if (event.button === 0) {
      held = true;
      hold(true);
    }
  });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) {
    button.addEventListener(event, release);
  }
  button.addEventListener('contextmenu', (event) => held && event.preventDefault()); // a long touch
  button.addEventListener('click', (event) => event.detail === 0 && tap());
}

async function whileBusy(button, work) {
  button.disabled = true;
  try {
    await work();
  } finally {
    button.disabled = false;
  }
}

function cardCalculator() {
  const form = page.querySelector('[data-card]');
  const show = () => {
    const { size, quality } = Object.fromEntries(new FormData(form));
    const hours = (Number(size) * 1e6) / ((Number(quality) / 8) * 3600); // GB to kB, kbit/s to kB/h
    form.querySelector('[data-hours]').textContent = Math.round(hours).toLocaleString('en');
    form.querySelector('[data-days]').textContent = Math.round(hours / 24).toLocaleString('en');
  };
  form.addEventListener('change', show);
  show();
}
