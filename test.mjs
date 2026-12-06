// Self-test for this entry (documentation/verification only — the grader never runs it).
//
// Run:  node test.mjs
//
// It scrambles a solved cube with several fixed move strings, solves each scramble with the same
// forward + inverse strategy as main.ts (at a much smaller node budget, so the test stays quick),
// and asserts that (a) each returned solution really solves its cube and (b) solving the same cube
// twice gives exactly the same moves (determinism).
import assert from 'node:assert';
import { Cube, parseMoves } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const SMALL_BUDGET = 200_000;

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

function invertSolution(moves) {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[moves.length - 1 - i];
    const p = m % 3;
    out[i] = ((m / 3) | 0) * 3 + (p === 1 ? 1 : 2 - p);
  }
  return out;
}

function solveCube(cube) {
  const forward = solve(cube, { maxLength: 22, nodes: SMALL_BUDGET }).moves
    ?? solve(cube, { maxLength: 22, first: true }).moves;
  const inv = solve(inverseCube(cube), { maxLength: 22, nodes: SMALL_BUDGET }).moves
    ?? solve(inverseCube(cube), { maxLength: 22, first: true }).moves;
  const fromInverse = inv === null ? null : invertSolution(inv);
  if (forward === null) return fromInverse;
  if (fromInverse === null) return forward;
  return fromInverse.length < forward.length ? fromInverse : forward;
}

const SCRAMBLES = [
  "R U R' U'",
  "F R U' R' U' R U R' F'",
  "U2 R2 F2 D' L B2 U R' F D2 L2 B U'",
  "B L2 D F' U2 R B' L D2 F U R2 B' L' U D",
  "D' B2 U L' F R2 D B U' L F2 R' D2 B U L'",
];

initTables();
for (const scramble of SCRAMBLES) {
  const scrambleMoves = parseMoves(scramble);
  assert.notEqual(scrambleMoves, null, `scramble parses: ${scramble}`);
  const cube = new Cube().apply(scrambleMoves);
  assert.equal(cube.isSolved(), false, `scramble is not trivial: ${scramble}`);

  const first = solveCube(cube);
  const second = solveCube(cube);
  assert.notEqual(first, null, `a solution is found for: ${scramble}`);
  assert.deepEqual(second, first, `deterministic across two runs for: ${scramble}`);

  const check = cube.clone().apply(first);
  assert.equal(check.isSolved(), true, `solution solves the cube for: ${scramble}`);
  console.log(`ok  scramble "${scramble}" -> ${first.length} moves`);
}
console.log('all tests passed');
