// Rubik's Cube solver entry for rubiks-cube-solver-01-run-20261206.
//
// Strategy (see README.md): Herbert Kociemba's two-phase algorithm, as in the contest's own house
// baseline (cube.mjs / twophase.mjs in this repository, adapted from make.fun's two-phase 1.0.0,
// cubejs-derived, MIT — see NOTICE), with two changes that beat the baseline's first-22-moves answer:
//
//   1. A large deterministic search budget: solve() keeps searching for shorter solutions until
//      17,000,000 search NODES are spent per view, instead of stopping at the first solution of
//      at most 22 moves.
//   2. Two views of every cube: the cube is solved forward, and its cubie INVERSE is solved with
//      the same budget; the inverse view's solution is inverted back into a solution of the
//      original cube, and the SHORTER of the two answers is written (ties keep the forward one).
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
 * Solves one view of a cube with the full node budget. If the budgeted search finds no solution
 * within MAX_LENGTH moves, falls back to the baseline behaviour: the first solution found.
 */
function solveView(cube) {
  const budgeted = solve(cube, { maxLength: MAX_LENGTH, nodes: NODE_BUDGET });
  if (budgeted.moves !== null) return budgeted.moves;
  const fallback = solve(cube, { maxLength: MAX_LENGTH, first: true });
  return fallback.moves;
}

/** Solves a cube forward and via its inverse, keeping the shorter solution (ties: forward). */
function solveCube(cube) {
  const forward = solveView(cube);
  const inverse = solveView(inverseCube(cube));
  const fromInverse = inverse === null ? null : invertSolution(inverse);
  if (forward === null) return fromInverse;
  if (fromInverse === null) return forward;
  return fromInverse.length < forward.length ? fromInverse : forward;
}

initTables();
for (const id of readdirSync(INPUT_DIR).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(cube) ?? [];
  mkdirSync(join(OUTPUT_DIR, id), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
