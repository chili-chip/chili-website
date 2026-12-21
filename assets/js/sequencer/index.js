// The sequencer page: a working toy in 3D, a loop that grows as you scroll, the pattern grid and the sampler.
import { followScroll } from '../product-page/scroll.js';
import { createStage } from '../product-page/stage.js';
import { ChiliLoop, KEY, SCREEN, TRACKS } from './firmware/loop.js';
import { Player } from './firmware/player.js';
import { LOOPS } from './loops.js';
import { openMicrophone } from './microphone.js';
import { sequencer3d } from './model.js';
import { builtInSamples } from './samples.js';
import { STEPS, Toy, loopText, parseLoop } from './toy.js';

const page = document.querySelector('[data-sequencer]');
const find = (selector) => page.querySelector(selector);
const all = (selector) => [...page.querySelectorAll(selector)];
/** The tracks each step of the page adds to the loop, and the one it puts on the keys. */
const CHAPTERS = {
  hero: { add: ['Kick', 'Hat'], show: 'Kick' },
  steps: { add: ['Snare', 'Clap'], show: 'Kick' },
  notes: { add: ['Bass', 'Lead'], show: 'Bass' },
  sample: { add: ['Sample A', 'Sample B'], show: 'Sample B' },
};
const KEYBOARD = '1234qwerasdfzxcv';
/** Names of the keys on the model and in data-press, by key number. */
const KEYS = [...Array.from({ length: STEPS }, (_, i) => String(i + 1)), 'play', 'write', 'track', 'shift'];
/** Note 0 as a MIDI note, for the tracks with real pitches. */
const BASE_NOTES = { Bass: 36, Lead: 60 };
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Below this peak a recording is only room noise. */
const QUIET = 0.02;

/** The toy starts at a volume for its own speaker, which is quiet for a web page. */
const VOLUME_CLICKS = 3;

const view = find('[data-stage]');
const screenCanvas = Object.assign(document.createElement('canvas'), SCREEN);
const screen = screenCanvas.getContext('2d');
const screenImage = screen.createImageData(SCREEN.width, SCREEN.height);
const shared = parseLoop(new URLSearchParams(window.location.hash.slice(1)).get('loop') ?? '');

const loop = await ChiliLoop.create({ locateFile: () => page.dataset.firmware });
const toy = new Toy(loop);
toy.turnUp(VOLUME_CLICKS);
builtInSamples().forEach((sample, slot) => loop.loadSample(slot, sample));
toy.load(shared ?? { tempo: LOOPS.bus.tempo, pattern: TRACKS.map(() => Array(STEPS).fill(null)) });
find('[data-shared-note]').hidden = !shared;

let audio; // promise of the Player, from the first click on
let recording = null;
let stage;
let lastScreen = '';

const grid = createGrid();
page.classList.add('is-playable');
followScroll(all('[data-step]'), enterChapter);
frame(performance.now());
void show3d();

for (const button of all('[data-press]')) {
  button.addEventListener('click', () => press(button.dataset.press));
}
for (const button of all('[data-wheel]')) {
  button.addEventListener('click', () => turnWheel(Number(button.dataset.wheel)));
}
for (const button of all('[data-load]')) {
  button.addEventListener('click', () => {
    toy.load(LOOPS[button.dataset.load]);
    if (!toy.playing) {
      press('play');
    }
    update();
  });
}
find('[data-tilt]').addEventListener('input', tilt);
find('[data-tempo]').addEventListener('input', ({ target }) => {
  toy.tempo = Number(target.value);
  update();
});
find('[data-record]').addEventListener('click', record);
find('[data-share]').addEventListener('click', share);

document.addEventListener('keydown', (event) => {
  const { target, key, repeat } = event;
  if (!inDemo() || repeat || event.ctrlKey || event.metaKey || event.altKey || target.closest('input, textarea, dialog, [contenteditable]')) {
    return;
  }
  const index = KEYBOARD.indexOf(key.toLowerCase());
  if (index >= 0 && key.length === 1) {
    press(KEYS[index]);
  } else if (key === ' ' && target === document.body) {
    event.preventDefault(); // no page jump while the toy is in view
    press('play');
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    recording?.finish();
    if (toy.playing) {
      press('play');
    }
  }
});

/** The page answers to the keyboard while the toy or the grid is on screen. */
function inDemo() {
  return find('[data-grid-section]').getBoundingClientRect().bottom > 0;
}

/** Browsers only start sound from a click or key press, so every control calls this. */
function startAudio() {
  audio ??= Player.start(loop).catch((error) => console.warn('No sound:', error));
}

function press(key) {
  if (recording) {
    recording.finish();
    return;
  }
  startAudio();
  toy.tap(KEYS.indexOf(key));
  stage?.push(key);
  update();
}

function turnWheel(direction) {
  startAudio();
  loop.wheel(direction);
  stage?.push(direction > 0 ? 'up' : 'down');
  update();
}

function tilt() {
  const amount = Number(find('[data-tilt]').value);
  toy.tilt(amount);
  stage?.lean(amount * 0.85);
}

/** Show the state of the loop on the page: in the grid and on the buttons. */
function update() {
  const { playing, tempo, track, live, pattern } = toy;
  grid.update(pattern);
  for (const button of all('[data-play-label]')) {
    button.textContent = playing ? 'Stop' : button.dataset.playLabel;
  }
  find('.sq-keys [data-press="write"]').setAttribute('aria-pressed', String(live));
  find('[data-tempo]').value = tempo;
  find('[data-tempo-value]').textContent = tempo;
  page.classList.toggle('is-playing', playing);
  const status = find('[data-status]');
  const text = `${playing ? 'Playing' : 'Stopped'}. ${TRACKS[track]}, ${tempo} beats per minute.`;
  if (status.textContent !== text) {
    status.textContent = text;
  }
}

/** Show the state of the toy itself, every frame: its screen, its lights and the step that plays. */
function frame(now) {
  requestAnimationFrame(frame);
  loop.tick(now);
  const pixels = loop.screen();
  const content = pixels.join('');
  if (content !== lastScreen) {
    lastScreen = content;
    pixels.forEach((on, i) => screenImage.data.set(on ? [232, 244, 255, 255] : [5, 6, 10, 255], i * 4));
    screen.putImageData(screenImage, 0, 0);
    stage?.screenChanged();
  }
  const lights = loop.lights().map(([r, g, b]) => (r + g + b ? `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}` : null));
  stage?.setLights(Object.fromEntries(lights.map((light, i) => [KEYS[i], light])));
  if (toy.live && toy.playing) {
    grid.update(toy.pattern); // playing live writes into the loop a moment later
  }
  grid.setPosition(toy.step);
  recording?.check();
}

function enterChapter(name) {
  view.dataset.pose = name;
  stage?.setPose(name);
  const chapter = CHAPTERS[name];
  if (!shared) {
    // The page may open or jump past a chapter, so add what the earlier ones hold too
    const names = all('[data-step]').map((element) => element.dataset.step);
    for (const passed of names.slice(0, names.indexOf(name) + 1)) {
      CHAPTERS[passed]?.add.forEach((track) => addTrack(track));
    }
  }
  if (name !== 'tilt') {
    find('[data-tilt]').value = 0;
    toy.tilt(0);
  }
  if (chapter && !recording) {
    toy.select(TRACKS.indexOf(chapter.show));
    if (!toy.playing) {
      for (let i = 0; i < 4; i++) {
        loop.render(4096); // skip the sound a track makes when it is picked: nobody pressed a key
      }
    }
  }
  update();
}

function addTrack(name) {
  const track = TRACKS.indexOf(name);
  toy.addTrack(track, LOOPS.bus.pattern[track]);
}

async function show3d() {
  try {
    stage = await createStage({
      product: sequencer3d,
      canvas: view.querySelector('canvas'),
      screenCanvas,
      modelUrl: view.dataset.model,
      labels: Object.fromEntries(all('[data-label]').map((label) => [label.dataset.label, label])),
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
      onPress: (key) => (key === 'wheel' ? turnWheel(1) : press(key)),
    });
  } catch (error) {
    console.warn('The 3D model is not available:', error);
    return; // the picture stays, and the pattern grid still plays
  }
  page.classList.add('is-live');
  stage.setPose(view.dataset.pose);
  for (const input of all('[name="colour"]')) {
    const choose = () => {
      if (input.checked) {
        view.dataset.colour = input.value;
        stage.setColour(input.value);
      }
    };
    input.addEventListener('change', choose);
    choose(); // the browser may restore an earlier choice
  }
  stage.screenChanged();
}

/** The whole loop at once: a row per track, a button per step. One tab stop, arrow keys move inside. */
function createGrid() {
  const rows = all('[data-row]').map((row) => [...row.querySelectorAll('button')]);
  let focus = [0, 0];
  const moveTo = (track, step) => {
    rows[focus[0]][focus[1]].tabIndex = -1;
    focus = [track, step];
    rows[track][step].tabIndex = 0;
  };
  rows.forEach((cells, track) =>
    cells.forEach((cell, step) => {
      cell.tabIndex = track || step ? -1 : 0;
      cell.addEventListener('click', () => {
        if (recording) {
          return;
        }
        startAudio();
        moveTo(track, step);
        toy.toggle(track, step);
        update();
      });
      cell.addEventListener('keydown', (event) => {
        const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[event.key];
        if (move) {
          event.preventDefault();
          moveTo((track + move[0] + rows.length) % rows.length, (step + move[1] + STEPS) % STEPS);
          rows[focus[0]][focus[1]].focus();
        }
      });
    }),
  );
  let shown = -1;
  return {
    update(pattern) {
      rows.forEach((cells, track) =>
        cells.forEach((cell, step) => {
          const note = pattern[track][step];
          const name = note === null ? '' : noteName(TRACKS[track], note);
          cell.setAttribute('aria-pressed', String(note !== null));
          cell.setAttribute('aria-label', `${TRACKS[track]}, step ${step + 1}${name && `, ${name}`}`);
          cell.style.setProperty('--note', name ? barHeight(TRACKS[track], note) : 1);
        }),
      );
    },
    setPosition(step) {
      if (step !== shown) {
        rows.forEach((cells) => {
          cells[shown]?.classList.remove('is-now');
          cells[step]?.classList.add('is-now');
        });
        shown = step;
      }
    },
  };
}

/** What a step plays, for screen readers: a pitch, a sample slot, or nothing for drums. */
function noteName(track, note) {
  if (track in BASE_NOTES) {
    const midi = BASE_NOTES[track] + note;
    return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
  }
  return { 'Sample A': `slot ${note + 1}`, 'Sample B': `${note - 12} semitones` }[track] ?? '';
}

function barHeight(track, note) {
  return track === 'Sample A' ? (note + 4) / (STEPS + 3) : (note + 8) / 44;
}

async function record() {
  if (recording) {
    recording.finish();
    return;
  }
  const button = find('[data-record]');
  const message = find('[data-record-status]');
  if (toy.playing) {
    press('play'); // or the microphone hears the loop
  }
  startAudio();
  message.textContent = 'Allow the microphone to record. The sound stays in this browser tab.';
  button.disabled = true;
  let peak = 0;
  let closeMicrophone;
  try {
    closeMicrophone = await openMicrophone((samples) => {
      if (loop.recording) {
        peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), peak);
        loop.microphone(samples);
      }
    });
  } catch (error) {
    console.warn('Recording failed:', error);
    message.textContent = 'No microphone here, or it is not allowed. The built-in sound still plays.';
    button.disabled = false;
    return;
  }

  toy.record(0, true);
  button.disabled = false;
  button.textContent = 'Stop recording';
  message.textContent = 'Recording. Make a noise!';
  const finish = () => {
    recording = null;
    toy.record(0, false);
    closeMicrophone();
    button.textContent = button.dataset.idleLabel;
    if (peak < QUIET) {
      loop.loadSample(0, builtInSamples()[0]);
      message.textContent = 'That was too quiet to use. Try again, closer to the microphone.';
      return;
    }
    message.textContent = "That's your sound now. It is in the loop, and the keys play it as notes.";
    addTrack('Sample A');
    addTrack('Sample B');
    toy.select(TRACKS.indexOf('Sample B'));
    if (!document.hidden) {
      press('play');
    }
  };
  recording = {
    finish,
    /** The toy stops by itself when the slot is full. */
    check() {
      if (!loop.recording) {
        finish();
      }
    },
  };
}

async function share() {
  const { origin, pathname } = window.location;
  const link = `${origin}${pathname}#loop=${loopText(toy)}`;
  const field = find('[data-share-link]');
  const message = find('[data-share-status]');
  field.value = link;
  field.hidden = false;
  try {
    await navigator.clipboard.writeText(link);
    message.textContent = 'Link copied. Recordings are not part of the link.';
  } catch {
    field.select();
    message.textContent = 'Copy the link above. Recordings are not part of it.';
  }
}
