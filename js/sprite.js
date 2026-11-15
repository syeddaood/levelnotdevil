// The pixel character: symmetric 16x16 grid, two-frame walk cycle.

import { SPRITE, SP, SPX } from './config.js';
import { player } from './state.js';

const BODY = [
"................",
"......XXXX......",
"......XXXX......",
"....XXXXXXXX....",
"...XXXXXXXXXX...",
"..XXXXXXXXXXXX..",
"...XXXXXXXXXX...",
"....XXXXXXXX....",
"....XXXXXXXX....",
".....XXXXXX....."];

const LEGS_A = [
"....XXXXXXXX....",
"....XXX..XXX....",
"...XXX....XXX...",
"..XXX......XXX..",
"..XXX......XXX..",
".XXXX......XXXX."];

const LEGS_B = [
"....XXXXXXXX....",
"....XXX..XXX....",
"....XXX..XXX....",
"....XXX..XXX....",
"....XXX..XXX....",
"...XXXX..XXXX..."];

export const FRAME_A = BODY.concat(LEGS_A); // legs apart (walk / jump)
export const FRAME_B = BODY.concat(LEGS_B); // legs together (walk / idle)

// Picks the right animation frame and draws the sprite at (px, py).
export function drawSprite(ctx, px, py, flip) {
  let frame;
  if (!player.onGround) frame = FRAME_A;
  else if (Math.abs(player.vx) > 0.4)
    frame = (Math.floor(player.animT / 14) % 2 === 0) ? FRAME_A : FRAME_B;
  else frame = FRAME_B;
  ctx.save();
  ctx.translate(px + (16 * SPX) / 2, 0);
  ctx.scale(flip, 1);
  ctx.translate(-(16 * SPX) / 2, 0);
  ctx.fillStyle = SPRITE;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
    if (frame[y][x] === 'X')
      ctx.fillRect(Math.round(x * SPX), Math.round(py + y * SPX), Math.ceil(SP), Math.ceil(SP));
  ctx.restore();
}
