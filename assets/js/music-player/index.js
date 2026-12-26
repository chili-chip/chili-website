// The music player page: a working player in 3D, the parts that follow the scroll, and the card calculator.
import { followScroll } from '../product-page/scroll.js';
import { createStage } from '../product-page/stage.js';
import { player3d } from './model.js';
import { VOLUME_STEPS, Player } from './player.js';
import { SCREEN_SIZE, drawScreen } from './screen.js';
import { Synth } from './synth.js';

const page = document.querySelector('[data-music-player]');
const all = (selector) => [...page.querySelectorAll(selector)];
const TICK_MS = 100;

cardCalculator();
void playerDemo();

async function playerDemo() {
  const view = page.querySelector('[data-stage]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const player = new Player();
  const synth = new Synth();
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = screenCanvas.height = SCREEN_SIZE;
  const ctx = screenCanvas.getContext('2d');
  let volumeUntil = 0;
  let stage;

  const draw = () => {
    const time = performance.now() / 1000;
    drawScreen(ctx, player, { time, showVolume: time < volumeUntil });
    stage?.screenChanged();
  };

  const press = (key) => {
    const { track, playing, position, volume } = player;
    synth.unlock();
    player.press(key);
    if (key === 'up' || key === 'down') {
      stage.turnWheel(key === 'up' ? 1 : -1);
    }
    stage.slide('hold', player.locked);
    if (player.volume !== volume) {
      volumeUntil = performance.now() / 1000 + 1.2;
    }
    synth.setVolume(player.volume / VOLUME_STEPS);
    if (!player.playing) {
      synth.stop();
    } else if (!playing || player.track !== track || player.position !== position) {
      synth.start(player.tune, player.position);
    }
    update();
  };

  const status = page.querySelector('[data-status]');
  const update = () => {
    draw();
    for (const button of all('[data-play-label]')) {
      button.textContent = player.playing ? 'Pause' : button.dataset.playLabel;
    }
    const text = player.playing ? `Playing ${player.tune.title}` : 'Paused';
    if (status.textContent !== text) {
      status.textContent = text;
    }
  };

  draw();
  try {
    stage = await createStage({
      product: player3d,
      canvas: view.querySelector('canvas'),
      screenCanvas,
      modelUrl: view.dataset.model,
      labels: Object.fromEntries(all('[data-label]').map((label) => [label.dataset.label, label])),
      reducedMotion,
      onKey: (key, down) => {
        stage.hold(key, down);
        if (down) {
          press(key);
        }
      },
      onWheel: (clicks) => press(clicks > 0 ? 'up' : 'down'),
      onWheelPush: (down) => {
        stage.pushWheel(down);
        if (down) {
          press('select');
        }
      },
      onSlide: press,
    });
  } catch (error) {
    console.warn('The 3D player is not available:', error);
    return; // the picture stays
  }
  page.classList.add('is-live');

  for (const button of all('[data-press]')) {
    button.addEventListener('click', () => {
      const key = button.dataset.press;
      press(key);
      stage.hold(key, true);
      stage.hold(key, false);
    });
  }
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

  followScroll(all('[data-step]'), (pose) => {
    view.dataset.pose = pose;
    stage.setPose(pose);
    if (pose === 'sync') {
      player.show('sync');
    } else if (player.screen === 'sync') {
      player.show('now');
    }
    draw();
  });

  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const { track } = player;
    player.tick((now - last) / 1000);
    last = now;
    if (player.track !== track) {
      synth.start(player.tune, 0);
      update();
    }
    synth.queue();
    if (!document.hidden && (player.playing || player.screen !== 'now' || now / 1000 < volumeUntil + 0.2)) {
      draw();
    }
  }, TICK_MS);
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
