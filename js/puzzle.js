// Pure rules for puzzle rounds: no DOM and no networking, so they are easy to test.
import { MAX_POINTS, pointsFor } from './game.js';

export const COLS = 4;
export const ROWS = 3;
export const PIECES = COLS * ROWS;
export const PIECE_SECONDS = 4; // between pieces, the same in every game
export const MAX_STREAK = 2; // never more than this many rounds of one type in a row
export const TYPES = ['clues', 'puzzle', 'paint'];
export const MODES = ['mix', ...TYPES];

/** A small repeatable random generator, so a replayed round gets the same puzzle. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 'clues', 'puzzle' or 'paint' for the next round, given the types already played. */
export function chooseRoundType(mode, played, random = Math.random) {
  if (TYPES.includes(mode)) return mode;
  const pick = (types) => types[Math.floor(random() * types.length)];
  // The first three rounds show off one of each, in any order.
  const unseen = TYPES.filter((type) => !played.includes(type));
  if (played.length < TYPES.length && unseen.length) return pick(unseen);
  const recent = played.slice(-MAX_STREAK);
  if (recent.length === MAX_STREAK && recent.every((type) => type === recent[0])) {
    return pick(TYPES.filter((type) => type !== recent[0]));
  }
  return pick(TYPES);
}

/** One piece is in place at the start, then one more after each interval. */
export function piecesShown(elapsedMs, pieceCount) {
  return Math.max(1, Math.min(pieceCount, 1 + Math.floor(elapsedMs / (PIECE_SECONDS * 1000))));
}

/** Full points with one piece showing, dropping evenly to the minimum at the last piece. */
export function puzzlePoints(shown, pieceCount) {
  return shown <= 1 ? MAX_POINTS : pointsFor(shown - 1, pieceCount - 1);
}

export function puzzleLengthMs(pieceCount, { finalSeconds }) {
  return ((pieceCount - 1) * PIECE_SECONDS + finalSeconds) * 1000;
}

/** Piece numbers (left to right, top to bottom) in the order they are placed. */
export function placementOrder(pieceCount, random) {
  const order = Array.from({ length: pieceCount }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * Cuts a width x height board into pieces. Each piece is a closed outline:
 * [x, y] start, then cubic curves [x1, y1, x2, y2, x, y]. Neighbours are built from
 * the same cut, one of them walking it backwards, so they always fit exactly.
 */
export function cutPieces(cols, rows, width, height, random) {
  const w = width / cols;
  const h = height / rows;
  const wobble = (size) => (random() * 2 - 1) * size;

  // A cut is the points of three joined curves from (x, y) to (x + dx, y + dy).
  function cut(x, y, dx, dy, straight) {
    let shape;
    if (straight) {
      shape = Array.from({ length: 10 }, (_, i) => [i / 9, 0]);
    } else {
      const t = 0.1 + wobble(0.008);
      const shift = wobble(0.045);
      const rise = wobble(0.02);
      const skew = wobble(0.03);
      const side = random() < 0.5 ? 1 : -1;
      shape = [
        [0, 0], [0.2, wobble(0.03)], [0.5 + shift + skew, -t + rise],
        [0.5 - t + shift, t + rise],
        [0.5 - 2 * t + shift - skew, 3 * t + rise], [0.5 + 2 * t + shift - skew, 3 * t + rise],
        [0.5 + t + shift, t + rise],
        [0.5 + shift + skew, -t + rise], [0.8, wobble(0.03)], [1, 0],
      ].map(([along, out]) => [along, out * side]);
    }
    return shape.map(([along, out]) => [x + dx * along - dy * out, y + dy * along + dx * out]);
  }

  const across = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols },
    (_, c) => cut(c * w, r * h, w, 0, r === 0 || r === rows)));
  const down = Array.from({ length: cols + 1 }, (_, c) => Array.from({ length: rows },
    (_, r) => cut(c * w, r * h, 0, h, c === 0 || c === cols)));

  const pieces = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sides = [across[r][c], down[c + 1][r], [...across[r + 1][c]].reverse(), [...down[c][r]].reverse()];
      const curves = sides.flatMap((p) => [0, 3, 6].map((i) => [...p[i + 1], ...p[i + 2], ...p[i + 3]]));
      pieces.push({ col: c, row: r, x: (c + 0.5) * w, y: (r + 0.5) * h, start: sides[0][0], curves });
    }
  }
  return pieces;
}

export function outlinePath({ start, curves }) {
  const n = (v) => +v.toFixed(2);
  return `M${start.map(n).join()}${curves.map((c) => `C${c.map(n).join()}`).join('')}Z`;
}
