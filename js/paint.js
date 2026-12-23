// Pure rules for painting rounds: no DOM and no networking, so they are easy to test.
import { MAX_POINTS } from './game.js';

export const BUZZ_SECONDS = 10;    // to type an answer after buzzing in
export const BUZZ_GRACE_MS = 1000; // for the answer to travel, and for a slow phone
export const WRONG_BUZZ = -250;
export const PAINT_STEPS = 80;     // points drop 10 at a time, from 1000 to 200
const MIN_POINTS = 200;

/** How much of the picture is painted, from 0 to 1. */
export function paintProgress(elapsedMs, { paintSeconds }) {
  return Math.max(0, Math.min(1, elapsedMs / (paintSeconds * 1000)));
}
export function paintStep(elapsedMs, settings) {
  return Math.floor(paintProgress(elapsedMs, settings) * PAINT_STEPS + 1e-9);
}
export function paintPoints(step) {
  return Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * step / PAINT_STEPS);
}
export function paintLengthMs({ paintSeconds, finalSeconds }) {
  return (paintSeconds + finalSeconds) * 1000;
}

export const BRUSH = 84;           // brush width, on a 920 x 690 canvas
const PATCH_COLS = 5;
const PATCH_ROWS = 4;
const STEPS_DOWN = 60;             // brush positions while painting one patch
const STEPS_UP = 6;                // and while moving to the next

/**
 * The path of the brush over the whole canvas, as evenly timed positions { x, y, down }.
 * It scrubs one patch at a time, wandering to a nearby unpainted patch after each.
 */
export function brushPath(width, height, random) {
  const [w, h] = [width / PATCH_COLS, height / PATCH_ROWS];
  const left = Array.from({ length: PATCH_COLS * PATCH_ROWS }, (_, i) => ({ col: i % PATCH_COLS, row: Math.floor(i / PATCH_COLS) }));
  const path = [];
  let at = left[Math.floor(random() * left.length)];
  while (at) {
    left.splice(left.indexOf(at), 1);
    // Three overlapping passes, side to side or up and down.
    const upright = random() < 0.4;
    const [along, across] = upright ? [h, w] : [w, h];
    const flip = random() < 0.5 ? -1 : 1;
    const lean = (random() - 0.5) * 0.5; // so the patches do not line up like tiles
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    const corners = [];
    for (let pass = 0; pass < 3; pass++) {
      const side = (pass - 1) * across / 3;
      const end = (pass % 2 ? 1 : -1) * flip * (along / 2 - BRUSH * 0.2);
      for (const e of [end, -end]) {
        const [a, b] = [e + (random() - 0.5) * 34, side + (random() - 0.5) * 8];
        corners.push([a * c - b * s, a * s + b * c]);
      }
    }
    const place = ([a, b]) => ({ x: (at.col + 0.5) * w + (upright ? b : a), y: (at.row + 0.5) * h + (upright ? a : b) });
    const start = place(corners[0]);
    const from = path.at(-1);
    if (from) for (let i = 1; i <= STEPS_UP; i++) path.push({ x: from.x + (start.x - from.x) * i / STEPS_UP, y: from.y + (start.y - from.y) * i / STEPS_UP, down: false });
    for (let i = 0; i < STEPS_DOWN; i++) {
      const t = (i / (STEPS_DOWN - 1)) * (corners.length - 1);
      const k = Math.min(corners.length - 2, Math.floor(t));
      const [p, q] = [corners[k], corners[k + 1]];
      path.push({ ...place([p[0] + (q[0] - p[0]) * (t - k), p[1] + (q[1] - p[1]) * (t - k)]), down: i > 0 });
    }
    const distance = (patch) => Math.hypot((patch.col - at.col) * 1.1, patch.row - at.row) + random() * 1.6;
    at = left.map((patch) => [distance(patch), patch]).sort((a, b) => a[0] - b[0])[0]?.[1];
  }
  return path;
}
