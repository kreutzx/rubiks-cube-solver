// Rubik's Cube solver entry for rubiks-cube-solver-01-run-20261206.
//
// Strategy (see README.md): Herbert Kociemba's two-phase algorithm, as in the contest's own house
// baseline (cube.mjs / twophase.mjs in this repository, adapted from make.fun's two-phase 1.0.0,
// cubejs-derived, MIT — see NOTICE), with three passes that beat the baseline's first-22-moves answer:
//
//   1. A large deterministic search budget: solve() keeps searching for shorter solutions until
//      17,000,000 search NODES are spent per view, instead of stopping at the first solution of
//      at most 22 moves.
//   2. Two views of every cube: the cube is solved forward, and its cubie INVERSE is solved with
//      the same budget; the inverse view's solution is inverted back into a solution of the
//      original cube, and the SHORTER of the two answers is kept as the current best (ties keep
//      the forward one).
//   3. A tighten pass: one more solve on the WINNING view (forward cube or inverse cube, whichever
//      produced the current best) with { maxLength: best - 1, nodes: 5,000,000 }, looking for a
//      strictly shorter solution; if it returns moves, they are inverted back when the winning
//      view was the inverse and replace the best.
//
// Total node budget is 39,000,000 per cube worst case (17M forward + 17M inverse + 5M tighten).
//
// Determinism: every budget is a node count, never the wall clock. This program never reads the
// clock, never uses randomness, and iterates instances in sorted order, so two runs on the same
// input produce byte-identical output.
//
// Local run on the kit practice set:
//   MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Per-view search budget, in search nodes (never time). */
const NODE_BUDGET = 17_000_000;
/** Tighten-pass search budget, in search nodes (never time). */
const TIGHTEN_BUDGET = 5_000_000;
const MAX_LENGTH = 22;

/** The cubie inverse of a cube: the cube that undoes it. */
function inverseCube(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[cube.cp[i]] = i;
    inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[cube.ep[i]] = i;
    inv.eo[cube.ep[i]] = cube.eo[i];
  }
  return inv;
}

/** Inverts a solution: reverse the order and invert each move (quarter <-> counter-quarter, half stays). */
function invertSolution(moves) {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[moves.length - 1 - i];
    const face = ((m / 3) | 0) * 3;
    const p = m % 3;
    out[i] = face + (p === 1 ? 1 : 2 - p);
  }
  return out;
}

/**
 * Solves a cube in three passes: forward and inverse views at the full node budget, then a
 * tighten pass on the winning view capped at best - 1. If all searches return null, falls back
 * to the baseline behaviour: the first solution found with { maxLength: 22, first: true }.
 */
function solveCube(cube) {
  const invCube = inverseCube(cube);
  const forward = solve(cube, { maxLength: MAX_LENGTH, nodes: NODE_BUDGET }).moves;
  const inverseRaw = solve(invCube, { maxLength: MAX_LENGTH, nodes: NODE_BUDGET }).moves;
  const fromInverse = inverseRaw === null ? null : invertSolution(inverseRaw);

  // Pick the current best, remembering which view produced it (ties keep the forward view).
  let best = null;
  let winningCube = cube;
  let winningIsInverse = false;
  if (forward !== null && (fromInverse === null || forward.length <= fromInverse.length)) {
    best = forward;
    winningCube = cube;
    winningIsInverse = false;
  } else if (fromInverse !== null) {
    best = fromInverse;
    winningCube = invCube;
    winningIsInverse = true;
  }

  if (best !== null) {
    // Tighten pass: one more solve on the winning view, capped strictly below the best length.
    const tightenedRaw = solve(winningCube, { maxLength: best.length - 1, nodes: TIGHTEN_BUDGET }).moves;
    if (tightenedRaw !== null) {
      best = winningIsInverse ? invertSolution(tightenedRaw) : tightenedRaw;
    }
    return best;
  }

  const fallback = solve(cube, { maxLength: MAX_LENGTH, first: true });
  return fallback.moves;
}

initTables();
for (const id of readdirSync(INPUT_DIR).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(cube) ?? [];
  mkdirSync(join(OUTPUT_DIR, id), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
