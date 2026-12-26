// The sequencer page: the toy's real firmware in 3D, a loop that grows as you scroll, the pattern grid and the sampler.
import { fullView } from '../product-page/play.js';
import { followScroll } from '../product-page/scroll.js';
import { createStage } from '../product-page/stage.js';
import { Controls } from './controls.js';
import { ChiliLoop, KEY, SCREEN, TRACKS } from './firmware/loop.js';
import { Memory } from './firmware/memory.js';
import { Player } from './firmware/player.js';
import { LOOPS } from './loops.js';
import { openMidi } from './midi.js';
import { sequencer3d } from './model.js';
import { hasMotion, openMotion } from './motion.js';
import { builtInSamples } from './samples.js';
import { STEPS, Toy, readShared, shareText } from './toy.js';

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
/** Names of the keys on the model and in data-press, by key number. */
const KEYS = [...Array.from({ length: STEPS }, (_, i) => String(i + 1)), 'play', 'write', 'track', 'shift'];
/** Keys of the computer keyboard, by position and by key number. The same as in the firmware's emulator. */
const KEYBOARD = [
  ...['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR'],
  ...['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'],
  ...['Space', 'KeyG', 'KeyT', 'ShiftLeft'],
];
/** Note 0 as a MIDI note, for the tracks with real pitches. */
const BASE_NOTES = { Bass: 36, Lead: 60 };
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** The toy starts at a volume for its own speaker, which is quiet for a web page. */
const VOLUME_CLICKS = 3;
/** The LIGHT setting the toy starts with. The model shows the others relative to it. */
const NORMAL_LIGHT = 3;
const BATTERY = 80; // percent, there is no real one to measure
const KEEP_EVERY_MS = 1000;
const MICROPHONE_FOR_MS = 60_000;

const view = find('[data-stage]');
const canvas = view.querySelector('canvas');
const dialog = find('[data-full]');
const screenCanvas = Object.assign(document.createElement('canvas'), SCREEN);
const screen = screenCanvas.getContext('2d');
const screenImage = screen.createImageData(SCREEN.width, SCREEN.height);

const link = await readShared(new URLSearchParams(window.location.hash.slice(1)).get('loop'));
const memory = link ? new Memory([], null) : await Memory.open();
const loop = await ChiliLoop.create({ locateFile: () => page.dataset.firmware, saved: link ? [] : memory.saved });
const shared = Boolean(link && loop.load(link));
const returning = !link && memory.saved.length > 0;
const toy = new Toy(loop);
const controls = new Controls(onKey);

/** The visitor's own loop is on the toy, so scrolling adds nothing to it. */
let own = shared || returning;
/** Something was done that is worth keeping. Never set for a shared loop: that must not replace the visitor's own. */
let changed = false;
let audio; // promise of the Player, from the first click on
let recording = null;
let stage;
let sendMidi;
let lastScreen = '';
let lastState = '';
let lastKept = 0;
let notice = ''; // a message about the microphone, until the next key
let sensor = null; // the last angle of the phone, once that is used

if (!returning) {
  toy.turnUp(VOLUME_CLICKS);
  builtInSamples().forEach((sample, slot) => loop.loadSample(slot, sample));
}
if (!own) {
  toy.load({ tempo: LOOPS.bus.tempo, pattern: TRACKS.map(() => Array(STEPS).fill(null)) });
}
find('[data-shared-note]').hidden = !shared;
find('[data-returning-note]').hidden = !returning;
loop.status(BATTERY, false);

const grid = createGrid();
page.classList.add('is-playable');
followScroll(all('[data-step]'), enterChapter);
frame(performance.now());
void show3d();

// ---- keys, wheel and tilt

/** A key of the toy really went down or up. */
function onKey(key, down) {
  startAudio();
  notice = down ? '' : notice;
  if (key !== KEY.PLAY) {
    changed = true;
    own ||= key === KEY.SHIFT; // other patterns and settings are not part of the story
  }
  const wasRecording = loop.recording;
  loop.key(key, down);
  stage?.hold(KEYS[key], down);
  if (!wasRecording && loop.recording) {
    void listen();
  }
}

function touch(name, down) {
  if (recording) {
    if (down) {
      recording.finish();
    }
    return;
  }
  controls.touch(KEYS.indexOf(name), down, performance.now());
}

/** For the page's own play buttons, which also work when the toy is off. */
function playOrStop() {
  recording?.finish();
  wake();
  controls.releaseAll();
  controls.tap(KEY.PLAY);
}

function turnWheel(clicks) {
  startAudio();
  controls.used();
  changed = true;
  loop.wheel(clicks);
  stage?.turnWheel(clicks);
}

function pushWheel(down) {
  startAudio();
  controls.used();
  loop.wheelPush(down);
  stage?.pushWheel(down);
}

/** The model was turned by hand: its top edge away from you is forward. */
function onTurn(x, y) {
  if (!sensor) {
    loop.tilt(-Math.sin(x), Math.sin(y));
  }
}

function onMotion(forward, side) {
  if (!sensor || !controls.isDown(KEY.SHIFT)) {
    sensor = { forward, side };
  }
  loop.tilt(forward, side);
  stage?.lean(sensor.forward - forward, side - sensor.side);
}

function wake() {
  startAudio();
  loop.power(true);
}

/** Browsers only start sound from a click or key press, so every control calls this. */
function startAudio() {
  if (navigator.userActivation && !navigator.userActivation.isActive) {
    return; // a finger that just went down does not count yet, but it will when it goes up
  }
  audio ??= Player.start(loop).catch((error) => console.warn('No sound:', error));
  void audio.then((player) => player?.context.state !== 'running' && player?.context.resume());
}

for (const button of all('[data-press]')) {
  if (!button.closest('[data-keys]')) {
    button.addEventListener('click', playOrStop);
    continue;
  }
  const name = button.dataset.press;
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId);
    touch(name, true);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    button.addEventListener(type, () => touch(name, false));
  }
  button.addEventListener('click', ({ detail }) => {
    if (detail === 0) { // from a keyboard or a screen reader
      touch(name, true);
      touch(name, false);
    }
  });
}
for (const button of all('[data-wheel]')) {
  button.addEventListener('click', () => turnWheel(Number(button.dataset.wheel)));
}
for (const button of all('[data-wheel-push]')) {
  button.addEventListener('click', () => {
    pushWheel(true);
    pushWheel(false);
  });
}

document.addEventListener('keydown', (event) => {
  const { target, code } = event;
  if (event.ctrlKey || event.metaKey || event.altKey || !inDemo() || target.closest('input:not([type="radio"], [type="checkbox"]), textarea, [contenteditable]')) {
    return;
  }
  const atToy = dialog.open || target === canvas || controls.pinned.length > 0 || KEYBOARD.some((_, key) => controls.isDown(key));
  const onButton = target.closest('button, a, summary, input') && target !== canvas;
  if (code === 'ArrowUp' || code === 'ArrowDown') {
    if (atToy && !target.closest('[data-row], input')) {
      event.preventDefault();
      turnWheel(code === 'ArrowUp' ? 1 : -1);
    }
    return;
  }
  if (code === 'Enter' && atToy && !onButton) {
    event.preventDefault();
    if (!event.repeat) {
      pushWheel(true);
    }
    return;
  }
  const key = KEYBOARD.indexOf(code === 'ShiftRight' ? 'ShiftLeft' : code);
  if (key < 0 || (code === 'Space' && onButton)) {
    return;
  }
  if (code === 'Space') {
    event.preventDefault(); // no page jump while the toy is in view
  }
  if (!event.repeat && !recording) {
    controls.used();
    controls.hold(key, true, 'keyboard');
  }
});
document.addEventListener('keyup', ({ code }) => {
  const key = KEYBOARD.indexOf(code === 'ShiftRight' ? 'ShiftLeft' : code);
  if (key >= 0) {
    controls.hold(key, false, 'keyboard');
  } else if (code === 'Enter') {
    pushWheel(false);
  }
  startAudio();
});
window.addEventListener('blur', () => controls.releaseAll());

/** The page answers to the keyboard while the toy or the grid is on screen. */
function inDemo() {
  return dialog.open || find('[data-grid-section]').getBoundingClientRect().bottom > 0;
}

find('[data-tilt]').addEventListener('input', tilt);

/** The slider holds SHIFT and tips the toy. */
function tilt() {
  const amount = Number(find('[data-tilt]').value);
  controls.hold(KEY.SHIFT, amount > 0, 'slider');
  loop.tilt(amount);
  stage?.lean(-amount * 0.85);
}

// ---- the rest of the page

for (const button of all('[data-load]')) {
  button.addEventListener('click', () => {
    recording?.finish();
    wake();
    toy.load(LOOPS[button.dataset.load]);
    changed = own = true;
    if (!loop.playing) {
      playOrStop();
    }
  });
}
find('[data-tempo]').addEventListener('input', ({ target }) => {
  loop.tempo = Number(target.value);
  changed = true;
});
find('[data-record]').addEventListener('click', record);
find('[data-share]').addEventListener('click', share);
find('[data-headphones]').addEventListener('change', ({ target }) => {
  loop.headphones = target.checked;
});
find('[data-usb]').addEventListener('change', ({ target }) => loop.status(BATTERY, target.checked));
find('[data-reset]').addEventListener('click', async () => {
  if (find('[data-reset]').dataset.sure === undefined) {
    find('[data-reset]').dataset.sure = '';
    find('[data-reset]').textContent = 'Really erase it all?';
    return;
  }
  await memory.clear();
  window.location.assign(window.location.pathname);
});
connect('[data-midi]', 'requestMIDIAccess' in navigator, 'MIDI is connected', async () => {
  sendMidi = await openMidi((bytes) => loop.midiIn(bytes));
});
connect('[data-motion]', hasMotion, 'Hold SHIFT and move your phone', () => openMotion(onMotion));

/** A button that asks for something once, and is only there when the browser has it. */
function connect(selector, available, done, action) {
  const button = find(selector);
  button.hidden = !available;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await action();
      button.textContent = done;
    } catch (error) {
      console.warn(error);
      button.textContent = 'Not allowed by the browser';
    }
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    recording?.finish();
    controls.releaseAll();
    void audio?.then((player) => player?.closeMicrophone());
    loop.flush(); // also stops it
    keep();
  }
});

function keep() {
  if (changed && !shared) {
    memory.keep(loop.changes()).catch((error) => console.warn('Not saved:', error));
  }
}

/** Everything that follows the toy, every frame: its screen and lights, the grid, the buttons and the messages. */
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
  stage?.setLights(Object.fromEntries(loop.lights().map((light, i) => [KEYS[i], colourOf(light)])), Math.sqrt(loop.brightness / NORMAL_LIGHT));
  grid.setPosition(loop.step);
  recording?.check();
  const messages = loop.midiOut();
  if (messages.length) {
    sendMidi?.(messages);
  }
  if (now - lastKept > KEEP_EVERY_MS) {
    lastKept = now;
    keep();
  }

  const state = { on: loop.on, playing: loop.playing, live: loop.live, tempo: loop.tempo, track: loop.track, notice, pinned: controls.pinned, pattern: loop.getPattern() };
  const text = JSON.stringify(state);
  if (text !== lastState) {
    lastState = text;
    show(state);
  }
}

const colourOf = ([r, g, b]) => (r + g + b ? `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}` : null);

function show({ on, playing, live, tempo, track, notice, pinned, pattern }) {
  grid.update(pattern);
  for (const button of all('[data-play-label]')) {
    button.textContent = playing ? 'Stop' : button.dataset.playLabel;
  }
  for (const button of all('[data-keys] [data-press]')) {
    const key = KEYS.indexOf(button.dataset.press);
    button.setAttribute('aria-pressed', String(pinned.includes(key) || (key === KEY.WRITE && live)));
  }
  find('[data-tempo]').value = tempo;
  find('[data-tempo-value]').textContent = tempo;
  page.classList.toggle('is-playing', playing);
  const names = pinned.map((key) => KEYS[key].toUpperCase());
  let hint = names.length ? `${names.join(' and ')} stays down. Tap it again to let go.` : notice;
  if (!on) {
    hint = 'It is off. Hold PLAY for a moment.';
  }
  for (const element of all('[data-hint]')) {
    element.textContent = hint;
  }
  find('[data-status]').textContent = on ? `${playing ? 'Playing' : 'Stopped'}. ${TRACKS[track]}, ${tempo} beats per minute. ${hint}` : hint;
}

function enterChapter(name) {
  view.dataset.pose = name;
  if (!dialog.open) {
    stage?.setPose(name);
  }
  if (!own) {
    // The page may open or jump past a chapter, so add what the earlier ones hold too
    const names = all('[data-step]').map((element) => element.dataset.step);
    for (const passed of names.slice(0, names.indexOf(name) + 1)) {
      CHAPTERS[passed]?.add.forEach((track) => addTrack(track));
    }
  }
  if (name !== 'tilt' && Number(find('[data-tilt]').value)) {
    find('[data-tilt]').value = 0;
    tilt();
  }
  if (CHAPTERS[name] && !recording && !loop.recording) {
    controls.releaseAll();
    toy.select(TRACKS.indexOf(CHAPTERS[name].show));
  }
}

function addTrack(name) {
  const track = TRACKS.indexOf(name);
  toy.addTrack(track, LOOPS.bus.pattern[track]);
}

async function show3d() {
  try {
    stage = await createStage({
      product: sequencer3d,
      canvas,
      screenCanvas,
      modelUrl: view.dataset.model,
      labels: Object.fromEntries(all('[data-label]').map((label) => [label.dataset.label, label])),
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
      onKey: touch,
      onWheel: turnWheel,
      onWheelPush: pushWheel,
      onTurn,
    });
  } catch (error) {
    console.warn('The 3D model is not available:', error);
    return; // the picture stays, and the pattern grid still plays
  }
  page.classList.add('is-live');
  stage.setPose(view.dataset.pose);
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
        wake();
        moveTo(track, step);
        toy.toggle(track, step);
        changed = true;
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

/** A recording started on the toy itself. The first time, the browser has to ask for the microphone. */
async function listen() {
  const message = find('[data-record-status]');
  const player = await audio;
  clearTimeout(listen.timer);
  listen.timer = setTimeout(() => player?.closeMicrophone(), MICROPHONE_FOR_MS);
  if (player?.microphone) {
    return true;
  }
  if (!recording) {
    controls.releaseAll(); // the question takes the finger off the keys
  }
  const tell = (text) => {
    message.textContent = notice = text;
  };
  tell('Allow the microphone to record. The sound stays in this browser.');
  try {
    await player.useMicrophone();
  } catch (error) {
    console.warn('Recording failed:', error);
    tell('No microphone here, or it is not allowed. The built-in sounds still play.');
    return false;
  }
  tell('The microphone is ready. Hold WRITE and a key to record.');
  return true;
}

/** The record button of the page does what fingers do on the toy: hold WRITE and key 1 on a sample track. */
async function record() {
  if (recording) {
    recording.finish();
    return;
  }
  const button = find('[data-record]');
  const message = find('[data-record-status]');
  wake();
  controls.releaseAll();
  if (loop.playing) {
    controls.tap(KEY.PLAY); // or the microphone hears the loop
  }
  recording = { finish() {}, check() {} };
  button.disabled = true;
  const ready = await listen();
  button.disabled = false;
  recording = null;
  if (!ready) {
    return;
  }

  toy.select(TRACKS.indexOf('Sample A'));
  const before = loop.sampleFrames(0);
  controls.hold(KEY.WRITE, true, 'button');
  controls.hold(0, true, 'button');
  button.textContent = 'Stop recording';
  message.textContent = 'Recording. Make a noise!';
  const finish = () => {
    recording = null;
    controls.releaseAll();
    button.textContent = button.dataset.idleLabel;
    if (loop.sampleFrames(0) === before) {
      message.textContent = 'That was too quiet or too short. Try again, closer to the microphone.';
      return;
    }
    message.textContent = "That's your sound now. It is in the loop, and the keys play it as notes.";
    addTrack('Sample A');
    addTrack('Sample B');
    toy.select(TRACKS.indexOf('Sample B'));
    if (!document.hidden) {
      controls.tap(KEY.PLAY);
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
  const message = find('[data-share-status]');
  const { origin, pathname } = window.location;
  const field = find('[data-share-link]');
  try {
    field.value = `${origin}${pathname}#loop=${await shareText(loop)}`;
  } catch (error) {
    console.warn(error);
    message.textContent = 'This browser is too old to make a link.';
    return;
  }
  field.hidden = false;
  try {
    await navigator.clipboard.writeText(field.value);
    message.textContent = 'Link copied. Recordings are not part of the link.';
  } catch {
    field.select();
    message.textContent = 'Copy the link above. Recordings are not part of it.';
  }
}
