## Context

The app is a client-only React 19 + Vite + TypeScript game with no backend and no test framework. Puzzles were 45 flat JSON arrays of 81 integers under `puzzles/<difficulty>/`, each one hand-imported at the top of `src/puzzleService.ts` (46 import lines) and assembled into a `rawPuzzles` record. The service solved every grid eagerly at module load via `solveSudoku` in `src/utils.ts`.

The origin of the original 45 puzzles is unknown, which rules out simply fetching more from the same place and leaves the licensing of any replacement pack unclear. Generating locally sidesteps both problems: a Sudoku grid is not a copyrightable work, and a generator we own can be re-run whenever the library needs to grow.

The repo already contains a full technique engine under `src/hintDetection/` (singles, intersections, n-tuples, fish, wings, coloring, uniqueness) used by the hint modal. Difficulty tiers were chosen to line up with that engine so that the hardest technique a puzzle demands is one the app can actually explain.

## Goals / Non-Goals

**Goals:**
- ~100 puzzles per difficulty, every one uniquely solvable.
- Difficulty that reflects solving effort rather than clue count.
- A reproducible, dependency-free generator kept in the repo.
- Adding a puzzle requires no source edits.
- No regression in startup time as the library grows 9×.
- Existing puzzle ids preserved so stored games keep working.

**Non-Goals:**
- No regrading or renaming of the original 45 puzzles (it would orphan saved games); mismatches are documented instead.
- No on-the-fly generation in the app for this pass (see below).
- No change to `choosePuzzle`'s in-order selection strategy.
- No new UI for difficulty or puzzle browsing.

## Decisions

### Grade by hardest required technique, not clue count

The grader runs a candidate-elimination solver that applies techniques in tier order and records the highest tier it was forced to use:

| Tier | Techniques | Difficulty |
| --- | --- | --- |
| 1 | naked single, hidden single | Easy |
| 2 | locked candidates (pointing/claiming), naked pair, hidden pair | Medium |
| 3 | naked triple, hidden triple, X-Wing | Hard |
| 4 | naked/hidden quad, XY-Wing, XYZ-Wing, Swordfish | Expert |

A puzzle the grader cannot finish needs chain logic beyond this set; those are classified Expert, matching what the legacy Expert set already contained.

Clue counts were kept in the ranges the existing set uses (38 / 30 / 23-27 / 22-28) so the boards look the same at a glance. Generation is rejection sampling: dig to a target clue count, grade, discard if the tier is wrong.

**Alternative rejected:** reusing `src/hintDetection/` directly for grading. It is TypeScript geared toward *presenting* one hint against the player's pencil marks, and the repo has no TS runner for scripts. A self-contained bitmask grader in the script is faster and keeps the build unaffected.

### Pre-generate files rather than generate at runtime

Measured cost of producing one accepted puzzle (Node 21, this machine):

| Tier | p50 | p90 | worst |
| --- | --- | --- | --- |
| easy | 1 ms | — | 4 ms |
| medium | 11 ms | 25 ms | 76 ms |
| hard | 350 ms | 859 ms | 1409 ms |
| expert | 3 ms | — | 15 ms |

Hard is the expensive tier because it is a *narrow band* — it must require triples or an X-Wing but **not** wings or chains — so it rejects ~114 candidates per hit. On the main thread that is a visible stall when starting a new game, and it would break offline determinism and the seen-puzzle tracking that assumes stable ids. Pre-generating is instant, offline, and reproducible.

`generateGraded(name, rand)` is exported from the script so the same logic can later be moved into a Web Worker if infinite puzzles are wanted.

### Discover puzzles with `import.meta.glob`, solve lazily

`import.meta.glob("../puzzles/*/*.json", { eager: true, import: "default" })` replaces the hand-written imports; folder name maps to difficulty, basename becomes the id, and `easy-test` is special-cased to the `Test` difficulty since it lives beside the easy puzzles.

Solving 400 grids at module load with the existing naive `solveSudoku` (first-empty-cell with an O(81) peer scan per placement) would cost hundreds of milliseconds of startup on 22-clue puzzles. Each puzzle now exposes `solution` as a memoizing getter, so a grid is solved the first time it is read and never again. This keeps the `Puzzle` type and every consumer unchanged.

### Leave the legacy 45 in place

22 of the 45 original puzzles do not match their folder under technique grading — all 11 Mediums are singles-only, 7 Hards are pair-level, 4 Hards need chains, and 4 Experts are pair-level. Moving or renaming them would break `puzzleId` references in saved games and completion history in IndexedDB. They are recorded in the spec as named exceptions and can be deleted later once stored-record cleanup is handled.

## Risks / Trade-offs

- **Expert plays harder than before.** 73 of 88 generated Expert puzzles need chain logic, versus 5 of 12 legacy ones, because Expert accepts anything at or above the wing/fish tier. The hint engine's coloring and uniqueness detectors are the intended aid. Rebalancing toward wings and Swordfish is a one-line change to the tier's accept list if it proves too punishing.
- **Difficulty is inconsistent within a folder** until the legacy puzzles are removed — a player can draw a singles-only "Medium" right after a pair-level one.
- **Bundle grows ~80 KB raw / ~25 KB gzipped.** Acceptable for a client-only app; if the library grows much beyond this, the glob should move to lazy `import()` per difficulty.
- **The grader defines the tiers.** A puzzle labelled Expert because *this* technique set cannot finish it might be solvable by a technique the set omits. That is a labelling imprecision, not a correctness bug — uniqueness is verified by brute force independently.

## Migration Plan

None required. Puzzle ids are stable, the `Puzzle` shape is unchanged, and no stored data is touched. The change is additive to the content directory plus an internal rewrite of one module.
