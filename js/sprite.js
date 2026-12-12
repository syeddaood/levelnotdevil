// The old pixel character's two frames (kept for reference: the engine's contact shape, js/retro/engine.js,
// still matches them). The character is now drawn by js/character.js.

import { SPRITE, SP, SPX } from './config.js';
import { player } from './state.js';
import { poseOf, drawRunner } from './character.js';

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

// Draws the character at (px, py) = top-left of its 16-cell box (the older, non-retro renderer).
export function drawSprite(ctx, px, py, flip) {
  const t = performance.now() / 1000, size = 16 * SPX;
  const who = !player.onGround ? { grounded: false, vy: (player.vy || 0) * 40 }
    : Math.abs(player.vx) > 0.4 ? { phase: player.animT / 28 } : null;
  drawRunner(ctx, px + size / 2, py + size, size, poseOf(who, t), t * 9, flip < 0 ? -1 : 1);
}
