// Draws the toy's 72x40 screen. It has one colour, so everything is on or off.
import { drawText, textWidth } from '../product-page/font.js';
import { STEPS, noteName } from './loop.js';

export const SCREEN = { width: 72, height: 40 };
const ON = '#e8f4ff';
const OFF = '#05060a';

/** `recording` is null or { slot, level, seconds }. */
export function drawScreen(ctx, loop, { position, recording }) {
  ctx.fillStyle = OFF;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  if (recording) {
    drawRecording(ctx, recording);
    return;
  }
  const { current, tempo, shift, mode, track } = loop;
  drawText(ctx, mode === 'track' ? 'Track' : current.name, 1, 1, ON);
  right(ctx, shift ? 'Shift' : { step: '', write: 'Write', track: '1-8' }[mode], 1, 1);

  drawText(ctx, String(tempo), 1, 12, ON, 2);
  if (loop.isDrum) {
    const tune = loop.tune[track];
    right(ctx, tune > 0 ? `+${tune}` : String(tune), 12, 2);
  } else {
    right(ctx, (current.slots ? '#' : '') + noteName(current, loop.note), 12, 2);
  }

  for (let step = 0; step < STEPS; step++) {
    const x = 1 + step * 4 + Math.floor(step / 4) * 2;
    ctx.fillStyle = ON;
    if (loop.steps[track][step] === null) {
      ctx.fillRect(x + 1, 34, 1, 1);
    } else {
      ctx.fillRect(x, 31, 3, 5);
    }
    if (loop.playing && step === position) {
      ctx.fillRect(x, 38, 3, 1);
    }
  }
}

function drawRecording(ctx, { slot, level, seconds }) {
  drawText(ctx, 'Rec', 1, 1, ON, 2);
  right(ctx, String(slot + 1), 1, 2);
  drawText(ctx, `${seconds.toFixed(1)} s`, 1, 19, ON);
  ctx.fillStyle = ON;
  ctx.fillRect(1, 30, 70, 1);
  ctx.fillRect(1, 38, 70, 1);
  ctx.fillRect(1, 32, Math.round(70 * level), 5);
}

function right(ctx, text, y, scale) {
  drawText(ctx, text, SCREEN.width - textWidth(text, scale), y, ON, scale);
}
