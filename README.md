[![bounty](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/kreutzx/rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/kreutzx/rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

# Rubik's Cube solver — rubiks-cube-solver-01-run-20261206

A deterministic 3x3x3 Rubik's Cube solver in the half-turn metric, built for the make.fun bounty
"Build the best Rubik's Cube solver". The graded entrypoint is `main.ts` (Node 22, no dependencies):
it reads every instance under `$MAKEFUN_INPUT_DIR` (default `/input`), and writes
`<output>/<id>/solution.txt` — move names joined by single spaces, with a trailing newline — for
each one.

## What the solver is

The core is Herbert Kociemba's two-phase algorithm exactly as the contest's house baseline
implements it: `cube.mjs` (the cubie model) and `twophase.mjs` (two-phase coordinates, move and
pruning tables, and the search) are adapted from the kit's `baselines/two-phase/` — make.fun's
two-phase 1.0.0, derived from cubejs 1.3.2 (MIT; see `LICENSE` and `NOTICE`, which credit
Petri Lehtinen, Ludovic Fernandez and cubejs). Phase 1 reduces the cube to the subgroup
<U, D, R2, F2, L2, B2>; phase 2 finishes it inside that subgroup.

Two ideas on top of the baseline are what beat it. The baseline stops at the **first** solution of
at most 22 moves; this entry instead:

1. **Searches much longer, on a node budget.** Each view of a cube is solved with
   `solve(cube, { maxLength: 22, nodes: 17_000_000 })` — the search keeps looking for shorter
   solutions until 17 million search nodes are spent, instead of returning the first 22-move
   answer it stumbles on.
2. **Solves both the cube and its inverse.** The cubie inverse of the cube is built
   (`icp[cp[i]] = i`, `ico[cp[i]] = (3 - co[i]) % 3`, `iep[ep[i]] = i`, `ieo[ep[i]] = eo[i]`) and
   solved with the same budget; that solution is inverted back (reverse the order, and map each
   move `m` to `face*3 + (p == 1 ? 1 : 2 - p)` where `p = m % 3`) into a solution of the original
   cube. The **shorter** of the forward and inverse answers is written; ties keep the forward
   answer, for determinism. The two views explore different phase-1 decompositions, so the
   inverse view often finds a shorter route than the forward view alone.

If a budgeted solve ever returns no moves, the driver falls back to
`solve(cube, { maxLength: 22, first: true })` — the baseline behaviour — for that view.

## Scoring

Each cube is worth up to 1,000 points: a solution that solves the cube earns
`200 + 800 * min(1, par / moves)^2`, where `moves` is the solution length in the half-turn metric
and `par` is two under the scramble length (14–16 on the practice set). Shorter is worth a lot:
at 22 moves a cube earns only ~572 points, while at par it earns the full 1,000. The set score is
1,000 × the mean points over the 10 cubes.

On the kit's practice set this entry scores **702,992** (mean 702.99 points/cube), against the
house baseline's ~572,600 (22 moves everywhere). Per-cube move counts on the practice set:
i001 19, i002 20, i003 20, i004 20, i005 19, i006 20, i007 20, i008 18, i009 19, i010 16.

## Determinism

The grader runs the program twice and requires byte-identical outputs. Every budget here is a
**node count, never the clock**: the program never reads the wall clock, uses no randomness, and
processes instances in sorted order, so the search explores exactly the same nodes on every run.
Verified locally: two full runs on the practice set produce byte-identical output trees.

## Runtime

The whole set shares one 60-second wall. Measured locally (this machine, Node, one process), a
full run over the 10 practice cubes — table build plus 20 budgeted solves (forward + inverse per
cube) — takes about **17.5 seconds**, comfortably inside the budget, and the node budgets (not
time) decide where each search stops, so a slower machine returns the same answers as long as it
finishes.

## Run and test locally

```sh
# Solve the kit practice set
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts

# Self-test: fixed scrambles, forward+inverse strategy at a small budget,
# asserts every solution solves its cube and is deterministic across two runs
node test.mjs
```

`test.mjs` is documentation/verification only; the grader never runs it.

## Files

- `main.ts` — the graded driver (input/output handling, inverse view, shorter-of-two choice).
- `cube.mjs` — cubie model, face turns, facelet parsing (`Cube`, `BASIC`, `moveName`, `parseMoves`).
- `twophase.mjs` — Kociemba two-phase tables and search (`initTables`, `solve`).
- `test.mjs` — the self-test above.
- `LICENSE` — MIT (from the kit baseline). `NOTICE` — upstream credits (cubejs / Petri Lehtinen /
  Ludovic Fernandez, and make.fun's two-phase 1.0.0).
