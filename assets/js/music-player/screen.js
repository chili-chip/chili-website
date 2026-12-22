// Draws the player's 128x128 screen. Colours are the console roles from the chilichip design tokens.
import { drawText, textWidth } from '../product-page/font.js';
import { VOLUME_STEPS } from './player.js';
import { ALBUMS, TUNES, duration } from './tunes.js';

const INK = '#07080c';
const PANEL = '#171b24';
const LINE = '#262c38';
const BONE = '#f4f1ea';
const MIST = '#9aa3b5';
const CHILI = '#ff3030';
const ON_CHILI = '#140407';
const LEAF = '#6fe33a';
const AMBER = '#ffb347';
const DEEP = '#4c0710';

export const SCREEN_SIZE = 128;
const ROW = 19;
/** Made-up numbers for the sync demo. */
const SYNC_TRACKS = 48;
const SYNC_SECONDS = 24;

/** `time` in seconds drives scrolling titles and the sync demo; `showVolume` replaces the progress bar. */
export function drawScreen(ctx, player, { time, showVolume }) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, SCREEN_SIZE, SCREEN_SIZE);
  if (player.screen === 'now') {
    drawNow(ctx, player, time, showVolume);
  } else if (player.screen === 'sync') {
    drawSync(ctx, time);
  } else {
    drawList(ctx, player, time);
  }
  if (player.locked) {
    ctx.fillStyle = LEAF;
    ctx.fillRect(0, 54, SCREEN_SIZE, 20);
    centred(ctx, 'Locked', 56, INK, 2);
  }
}

function drawNow(ctx, player, time, showVolume) {
  const { tune, position } = player;
  drawCover(ctx, tune.album, 28, 3, 2);
  if (!player.playing) {
    ctx.fillStyle = INK;
    ctx.fillRect(52, 27, 24, 24);
    ctx.fillStyle = BONE;
    ctx.fillRect(58, 32, 4, 14);
    ctx.fillRect(66, 32, 4, 14);
  }
  if (player.liked.has(player.track)) {
    drawHeart(ctx, 110, 5);
  }
  centred(ctx, tune.title, 78, BONE, 2);
  centred(ctx, 'chilichip', 97, MIST, 1);

  const fraction = showVolume ? player.volume / VOLUME_STEPS : position / duration(tune);
  ctx.fillStyle = LINE;
  ctx.fillRect(4, 109, 120, 4);
  ctx.fillStyle = showVolume ? LEAF : CHILI;
  ctx.fillRect(4, 109, Math.round(120 * fraction), 4);
  const [left, right] = showVolume
    ? ['Volume', String(player.volume)]
    : [clock(position), `-${clock(duration(tune) - position)}`];
  drawText(ctx, left, 4, 117, MIST);
  drawText(ctx, right, 124 - textWidth(right), 117, MIST);
}

function drawList(ctx, player, time) {
  const { rows, cursor } = player;
  const title = { home: 'Chilichip', albums: 'Albums', album: player.album.title, liked: 'Favourites' }[player.screen];
  statusBar(ctx, title, rows.length ? `${cursor + 1}/${rows.length}` : '');
  if (!rows.length) {
    centred(ctx, 'Nothing yet', 48, MIST, 1);
    centred(ctx, 'Press the heart key', 60, MIST, 1);
    return;
  }
  rows.forEach(({ label, track, album }, index) => {
    const y = 12 + index * ROW;
    const selected = index === cursor;
    if (selected) {
      ctx.fillStyle = CHILI;
      ctx.fillRect(0, y, SCREEN_SIZE, ROW - 1);
    }
    const colour = selected ? ON_CHILI : track === player.track ? LEAF : BONE;
    let x = 4;
    if (album) {
      drawCover(ctx, album.id, 3, y + 1, 0.5);
      x = 24;
    }
    // Clip long titles, and scroll the selected one
    const room = SCREEN_SIZE - 4 - x;
    const extra = Math.max(0, textWidth(label, 2) - room);
    const scroll = selected && extra ? Math.round(extra * (0.5 - 0.5 * Math.cos(time * 1.5))) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, room, ROW);
    ctx.clip();
    drawText(ctx, label, x - scroll, y + 2, colour, 2);
    ctx.restore();
  });
}

function drawSync(ctx, time) {
  const done = Math.floor(((time % SYNC_SECONDS) / SYNC_SECONDS) * (SYNC_TRACKS + 1));
  statusBar(ctx, 'Sync demo', 'Charging', LEAF);
  drawText(ctx, `${done} / ${SYNC_TRACKS}`, 4, 13, BONE, 2);
  ctx.fillStyle = LINE;
  ctx.fillRect(4, 31, 120, 4);
  ctx.fillStyle = LEAF;
  ctx.fillRect(4, 31, Math.round((120 * done) / SYNC_TRACKS), 4);
  const perAlbum = SYNC_TRACKS / ALBUMS.length;
  ALBUMS.forEach((album, index) => {
    const y = 42 + index * 28;
    const part = Math.max(0, Math.min(1, done / perAlbum - index));
    drawCover(ctx, album.id, 4, y, 0.5);
    drawText(ctx, album.title, 27, y - 1, part > 0 ? BONE : MIST, 2);
    ctx.fillStyle = LINE;
    ctx.fillRect(27, y + 16, 97, 3);
    ctx.fillStyle = part === 1 ? LEAF : CHILI;
    ctx.fillRect(27, y + 16, Math.round(97 * part), 3);
  });
}

function statusBar(ctx, left, right, rightColour = MIST) {
  drawText(ctx, left, 4, 1, MIST);
  drawText(ctx, right, 124 - textWidth(right), 1, rightColour);
}

function centred(ctx, text, y, colour, scale) {
  drawText(ctx, text, Math.round((SCREEN_SIZE - textWidth(text, scale) + scale) / 2), y, colour, scale);
}

function drawHeart(ctx, x, y) {
  ctx.fillStyle = CHILI;
  ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'].forEach((row, dy) => {
    [...row].forEach((bit, dx) => bit === '1' && ctx.fillRect(x + dx * 2, y + dy * 2, 2, 2));
  });
}

const clock = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

// Album covers, 36x36 pixels, drawn once and kept.
const covers = new Map();

function drawCover(ctx, id, x, y, scale) {
  if (!covers.has(id)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 36;
    COVERS[id](canvas.getContext('2d'));
    covers.set(id, canvas);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(covers.get(id), x, y, 36 * scale, 36 * scale);
}

function disc(ctx, cx, cy, radius, colour) {
  ctx.fillStyle = colour;
  for (let y = -radius; y <= radius; y++) {
    const half = Math.floor(Math.sqrt(radius * radius - y * y));
    ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

const COVERS = {
  tide(ctx) {
    ctx.fillStyle = DEEP;
    ctx.fillRect(0, 0, 36, 36);
    disc(ctx, 18, 17, 10, CHILI);
    disc(ctx, 18, 17, 7, AMBER);
    ctx.fillStyle = ON_CHILI;
    ctx.fillRect(0, 21, 36, 15);
    for (let row = 0; row < 7; row++) {
      ctx.fillStyle = row % 2 ? CHILI : AMBER;
      const width = 18 - row * 2;
      ctx.fillRect(18 - Math.floor(width / 2) + (row % 2 ? 2 : -1), 22 + row * 2, width, 1);
    }
  },
  bus(ctx) {
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, 36, 36);
    [[0, 9, 7], [7, 4, 6], [13, 11, 8], [21, 6, 7], [28, 2, 8]].forEach(([x, y, width], tower) => {
      ctx.fillStyle = tower % 2 ? LINE : '#565e6e';
      ctx.fillRect(x, y, width, 36 - y);
      ctx.fillStyle = AMBER;
      for (let wy = y + 2; wy < 20; wy += 3) {
        ctx.fillRect(x + 1 + ((wy + tower) % 3) * 2, wy, 1, 1);
      }
    });
    ctx.fillStyle = INK;
    ctx.fillRect(0, 31, 36, 5);
    ctx.fillStyle = LEAF;
    ctx.fillRect(5, 20, 25, 11);
    ctx.fillStyle = BONE;
    for (let x = 7; x < 28; x += 5) {
      ctx.fillRect(x, 22, 4, 4);
    }
    ctx.fillStyle = CHILI;
    ctx.fillRect(5, 28, 2, 2);
    disc(ctx, 11, 31, 2, MIST);
    disc(ctx, 24, 31, 2, MIST);
  },
  moon(ctx) {
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, 36, 36);
    ctx.fillStyle = MIST;
    [[3, 5], [30, 4], [8, 14], [33, 17], [5, 24], [27, 25], [14, 3]].forEach(([x, y]) => ctx.fillRect(x, y, 1, 1));
    disc(ctx, 19, 15, 10, BONE);
    disc(ctx, 15, 12, 2, '#d8d3c7');
    disc(ctx, 23, 18, 3, '#d8d3c7');
    disc(ctx, 17, 21, 1, '#d8d3c7');
    ctx.fillStyle = '#1e7300';
    ctx.fillRect(0, 30, 36, 6);
    ctx.fillStyle = LEAF;
    for (let x = 1; x < 36; x += 4) {
      ctx.fillRect(x, 29 - ((x * 7) % 3), 1, 3);
    }
  },
};
