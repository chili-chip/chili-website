// Album covers, 36x36 pixels. They are saved larger, because the player shows them at 72x72.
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

function disc(ctx, cx, cy, radius, colour) {
  ctx.fillStyle = colour;
  for (let y = -radius; y <= radius; y++) {
    const half = Math.floor(Math.sqrt(radius * radius - y * y));
    ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

export const COVERS = {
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
