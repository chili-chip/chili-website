// The console page: the console in 3D, running its real OS and games (web-console.js).
import { fullView } from '../product-page/play.js';
import { followScroll } from '../product-page/scroll.js';
import { createStage } from '../product-page/stage.js';
import { console3d } from './model.js';
import { PANEL } from './screen.js';
import { createConsole } from './web-console.js';

const page = document.querySelector('[data-console]');
const find = (selector) => page.querySelector(selector);
const all = (selector) => [...page.querySelectorAll(selector)];
/** Keys of the computer keyboard, by console button. */
const KEYBOARD = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', KeyK: 'a', KeyX: 'b', KeyJ: 'b', KeyC: 'x', KeyI: 'x', KeyV: 'y', KeyU: 'y',
  Enter: 'start', ShiftRight: 'select', ShiftLeft: 'select', Backspace: 'select',
};
const NAMES = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', a: 'A', b: 'B', x: 'X', y: 'Y', start: 'Start', select: 'Select' };

const view = find('[data-stage]');
const canvas = view.querySelector('canvas');
const dialog = find('[data-full]');
const screenCanvas = Object.assign(document.createElement('canvas'), PANEL);
const status = find('[data-status]');
/** Buttons down, by who holds them: a finger on the model, a key, or a button on the page. */
const holders = new Map();
let stage = null;
let machine = null;
let starting = null;

page.classList.add('is-playable');
followScroll(all('[data-step]'), (name) => {
  view.dataset.pose = name;
  if (!dialog.open) {
    stage?.setPose(name);
  }
});

/** Start the console the first time someone uses it: it plays sound, and that needs a click. */
function turnOn() {
  starting ??= createConsole({
    base: page.dataset.web,
    screen: screenCanvas,
    onFrame: () => stage?.screenChanged(),
    onPower: (on) => {
      stage?.setBacklight(on);
      status.textContent = on ? 'The console woke up.' : 'The console is asleep. Hold Start for a second to wake it.';
    },
  }).then((started) => {
    machine = started;
    page.classList.add('is-on');
    // buttons pressed while it was starting
    for (const [name, by] of holders) {
      machine.hold(name, by.size > 0);
    }
  });
  return starting;
}

function hold(name, down, by) {
  const set = holders.get(name) ?? new Set();
  holders.set(name, set);
  const was = set.size > 0;
  if (down) {
    set.add(by);
  } else {
    set.delete(by);
  }
  const now = set.size > 0;
  if (now === was) {
    return;
  }
  stage?.hold(name, now);
  if (now) {
    turnOn();
  }
  machine?.hold(name, now);
}

function onKeyboard(event) {
  const name = KEYBOARD[event.code];
  if (!name || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  event.preventDefault(); // the arrows must not scroll the page while you play
  if (!event.repeat) {
    hold(name, event.type === 'keydown', event.code);
  }
}

async function show3d() {
  try {
    stage = await createStage({
      product: console3d,
      canvas,
      screenCanvas,
      modelUrl: view.dataset.model,
      labels: Object.fromEntries(all('[data-label]').map((label) => [label.dataset.label, label])),
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
      onKey: (name, down) => hold(name, down, 'model'),
    });
  } catch (error) {
    console.warn('The 3D model is not available:', error);
    return; // the picture stays, and the buttons on the page still play
  }
  page.classList.add('is-live');
  stage.setPose(view.dataset.pose);
  fullView({
    dialog,
    canvas,
    buttons: all('[data-open-full]'),
    onChange: (open) => {
      stage.setPose(open ? 'full' : view.dataset.pose);
      canvas.focus();
    },
  });
  // the screen shows the console's own picture until it is on
  const screen = screenCanvas.getContext('2d');
  screen.fillStyle = '#000';
  screen.fillRect(0, 0, PANEL.width, PANEL.height);
  screen.fillStyle = '#f4f1ea';
  screen.font = '600 18px "IBM Plex Mono", monospace';
  screen.textAlign = 'center';
  screen.fillText('Press any button', PANEL.width / 2, PANEL.height / 2);
  stage.screenChanged();
}

// The keyboard plays while the model or full screen has focus, so the page still scrolls otherwise
for (const element of [canvas, dialog]) {
  element.addEventListener('keydown', onKeyboard);
  element.addEventListener('keyup', onKeyboard);
}
canvas.addEventListener('blur', () => {
  for (const [name, by] of holders) {
    for (const holder of [...by].filter((who) => who in KEYBOARD)) {
      hold(name, false, holder);
    }
  }
});

// Buttons on the page, for screen readers and as a second way in
for (const button of all('[data-press]')) {
  const name = button.dataset.press;
  button.setAttribute('aria-label', NAMES[name]);
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId);
    hold(name, true, `page-${event.pointerId}`);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    button.addEventListener(type, (event) => hold(name, false, `page-${event.pointerId}`));
  }
  button.addEventListener('keydown', (event) => {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
      event.preventDefault();
      hold(name, true, 'page-key');
    }
  });
  button.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      hold(name, false, 'page-key');
    }
  });
}
find('[data-turn-on]')?.addEventListener('click', () => {
  turnOn();
  canvas.focus();
});

show3d();
