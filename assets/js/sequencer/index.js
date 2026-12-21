// The sequencer page: a working toy in 3D, a loop that grows as you scroll, the pattern grid and the sampler.
import { followScroll } from '../product-page/scroll.js';
import { createStage } from '../product-page/stage.js';
import { Loop, STEPS, TRACKS, noteName, trackIndex } from './loop.js';
import { LOOPS } from './loops.js';
import { sequencer3d } from './model.js';
import { startRecording } from './recorder.js';
import { SCREEN, drawScreen } from './screen.js';
import { Synth } from './synth.js';

const page = document.querySelector('[data-sequencer]');
const find = (selector) => page.querySelector(selector);
const all = (selector) => [...page.querySelectorAll(selector)];
const TICK_MS = 25;
/** The tracks each step of the page adds to the loop, and the one it puts on the keys. */
const CHAPTERS = {
  hero: { add: ['kick', 'hat'], show: 'kick' },
  steps: { add: ['snare', 'clap'], show: 'kick' },
  notes: { add: ['bass', 'lead'], show: 'bass' },
  sample: { add: ['pads', 'keys'], show: 'keys' },
};
const KEYBOARD = '1234qwerasdfzxcv';

const view = find('[data-stage]');
const synth = new Synth();
const loop = LOOPS.bus();
const screenCanvas = Object.assign(document.createElement('canvas'), SCREEN);
const screen = screenCanvas.getContext('2d');
let stage;
let recording = null;
let position = -1;

const shared = Loop.parse(new URLSearchParams(window.location.hash.slice(1)).get('loop') ?? '');
if (shared) {
  loop.load(shared);
  find('[data-shared-note]').hidden = false;
} else {
  loop.muted = new Set(TRACKS.keys());
}

const grid = createGrid();
page.classList.add('is-playable');
update();
followScroll(all('[data-step]'), enterChapter);
void show3d();

for (const button of all('[data-press]')) {
  button.addEventListener('click', () => press(button.dataset.press));
}
for (const button of all('[data-wheel]')) {
  button.addEventListener('click', () => turnWheel(Number(button.dataset.wheel)));
}
for (const button of all('[data-load]')) {
  button.addEventListener('click', () => {
    loop.load(LOOPS[button.dataset.load]());
    loop.muted.clear();
    if (!loop.playing) {
      press('play');
    }
    update();
  });
}
find('[data-tilt]').addEventListener('input', ({ target }) => {
  synth.tilt(Number(target.value));
  stage?.lean(Number(target.value) * 0.85);
});
find('[data-tempo]').addEventListener('input', ({ target }) => {
  loop.tempo = Number(target.value);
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
    press(String(index + 1));
  } else if (key === ' ' && target === document.body) {
    event.preventDefault(); // no page jump while the toy is in view
    press('play');
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    recording?.stop();
    if (loop.playing) {
      press('play');
    }
  }
});

setInterval(() => {
  synth.queue();
  if (synth.position !== position || recording) {
    position = synth.position;
    draw();
  }
}, TICK_MS);

/** The page answers to the keyboard while the toy or the grid is on screen. */
function inDemo() {
  return find('[data-grid-section]').getBoundingClientRect().bottom > 0;
}

function press(key) {
  if (recording) {
    recording.stop();
    return;
  }
  synth.unlock();
  const { playing } = loop;
  const sound = loop.press(key, synth.nearestStep(loop.tempo));
  stage?.push(key);
  play(sound);
  if (loop.playing !== playing) {
    if (loop.playing) {
      synth.start(loop);
    } else {
      synth.stop();
    }
  }
  update();
}

function turnWheel(direction) {
  synth.unlock();
  stage?.push(direction > 0 ? 'up' : 'down');
  play(loop.turn(direction));
  update();
}

function play(sound) {
  if (sound) {
    synth.play(loop, sound);
  }
}

/** Show the state of the loop everywhere: on the toy, in the grid and on the buttons. */
function update() {
  draw();
  grid.update();
  for (const button of all('[data-play-label]')) {
    button.textContent = loop.playing ? 'Stop' : button.dataset.playLabel;
  }
  for (const button of all('.sq-keys [data-press]')) {
    const { press: key } = button.dataset;
    button.setAttribute('aria-pressed', String(key === 'shift' ? loop.shift : loop.mode === key));
  }
  find('[data-tempo]').value = loop.tempo;
  find('[data-tempo-value]').textContent = loop.tempo;
  page.classList.toggle('is-playing', loop.playing);
  const status = find('[data-status]');
  const text = `${loop.playing ? 'Playing' : 'Stopped'}. ${loop.current.name}, ${loop.tempo} beats per minute.`;
  if (status.textContent !== text) {
    status.textContent = text;
  }
}

function draw() {
  drawScreen(screen, loop, { position, recording: recording && { slot: 0, level: recording.level(), seconds: recording.seconds() } });
  stage?.screenChanged();
  stage?.setLights(recording ? { ...loop.lights(-1), 1: '#ff3030' } : loop.lights(position));
  grid.setPosition(position);
}

function enterChapter(name) {
  const chapter = CHAPTERS[name];
  view.dataset.pose = name;
  stage?.setPose(name);
  // The page may open or jump past a chapter, so add what the earlier ones hold too
  const names = all('[data-step]').map((element) => element.dataset.step);
  for (const passed of names.slice(0, names.indexOf(name) + 1)) {
    CHAPTERS[passed]?.add.forEach((id) => loop.muted.delete(trackIndex(id)));
  }
  if (chapter && !recording) {
    loop.select(trackIndex(chapter.show));
  }
  if (name === 'tilt') {
    stage?.lean(Number(find('[data-tilt]').value) * 0.85);
  }
  update();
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
  draw();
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
        synth.unlock();
        moveTo(track, step);
        if (loop.track !== track) {
          loop.select(track);
        }
        play(loop.toggle(track, step));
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
    update() {
      rows.forEach((cells, track) =>
        cells.forEach((cell, step) => {
          const note = loop.steps[track][step];
          const name = note === null ? '' : noteName(TRACKS[track], note);
          cell.setAttribute('aria-pressed', String(note !== null));
          cell.setAttribute('aria-label', `${TRACKS[track].name}, step ${step + 1}${name && `, ${name}`}`);
          cell.style.setProperty('--note', name ? (note + 4) / (STEPS + 3) : 1);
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

async function record() {
  const button = find('[data-record]');
  const message = find('[data-record-status]');
  if (recording) {
    recording.stop();
    return;
  }
  if (loop.playing) {
    press('play'); // or the microphone hears the loop
  }
  const ctx = synth.unlock();
  message.textContent = 'Allow the microphone to record. The sound stays in this browser tab.';
  button.disabled = true;
  try {
    const take = await startRecording(ctx);
    const start = performance.now();
    recording = { stop: take.stop, level: take.level, seconds: () => (performance.now() - start) / 1000 };
    button.disabled = false;
    button.textContent = 'Stop recording';
    message.textContent = 'Recording. Make a noise!';
    const sample = await take.done;
    if (sample) {
      synth.setSample(0, sample);
      message.textContent = "That's your sound now. It is in the loop, and the keys play it as notes.";
    } else {
      message.textContent = 'That was too quiet to use. Try again, closer to the microphone.';
    }
    recording = null;
    if (sample) {
      loop.muted.delete(trackIndex('pads'));
      loop.muted.delete(trackIndex('keys'));
      loop.select(trackIndex('keys'));
      press('play');
    }
  } catch (error) {
    console.warn('Recording failed:', error);
    message.textContent = 'No microphone here, or it is not allowed. The built-in sound still plays.';
  }
  recording = null;
  button.disabled = false;
  button.textContent = button.dataset.idleLabel;
  update();
}

async function share() {
  const { origin, pathname } = window.location;
  const link = `${origin}${pathname}#loop=${loop}`;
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
