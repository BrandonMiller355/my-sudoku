## 1. Generator

- [x] 1.1 Add `scripts/generatePuzzles.mjs` with a bitmask brute-force solver (`countSolutions`) used both to build random full grids and to verify uniqueness.
- [x] 1.2 Implement the technique grader: naked/hidden singles, locked candidates, naked/hidden pairs, triples and quads, X-Wing and Swordfish, XY-Wing and XYZ-Wing; return the highest tier required, or `null` when the set cannot finish the puzzle.
- [x] 1.3 Implement `dig()`: remove cells in random order, keeping a removal only while the grid still has exactly one solution, until the target clue count is reached.
- [x] 1.4 Define the tier table (Easy 38 clues / tier 1, Medium 30 / tier 2, Hard 23-27 / tier 3, Expert 22-28 / tier 4 or chains) and export `generateGraded()` for reuse.
- [x] 1.5 Seed generation with a deterministic PRNG (`mulberry32`) and accept `--target` / `--seed` flags so runs are reproducible.
- [x] 1.6 Skip grids already present on disk, and continue numbering from the highest existing file so reruns are additive.

## 2. Grading the existing library

- [x] 2.1 Grade all 45 original puzzles and confirm whether the folders reflect solving difficulty.
- [x] 2.2 Record the finding: labels track clue count, not technique — all 11 Mediums are singles-only, Hard and Expert are near-indistinguishable.
- [x] 2.3 Confirm with the user which grading model the new puzzles should use (technique-based, legacy puzzles left in place).

## 3. Generation

- [x] 3.1 Measure per-tier generation cost to decide between pre-baked files and on-the-fly generation (`scripts/benchGeneration.mjs`).
- [x] 3.2 Generate to 100 per difficulty: 89 easy, 89 medium, 89 hard, 88 expert.
- [x] 3.3 Verify clue counts land in the intended per-tier ranges.

## 4. Validation

- [x] 4.1 Add `scripts/verifyPuzzles.mjs` checking 81-integer shape, exactly one solution, cross-library duplicates, and graded tier against folder.
- [x] 4.2 Run it across all 401 files — no failures.
- [x] 4.3 Add `puzzles:generate` and `puzzles:verify` npm scripts.

## 5. Loading

- [x] 5.1 Replace the 46 hand-written imports in `src/puzzleService.ts` with `import.meta.glob("../puzzles/*/*.json", { eager: true, import: "default" })`.
- [x] 5.2 Derive id from the file basename and difficulty from the folder; keep `easy-test` mapped to the `Test` difficulty.
- [x] 5.3 Sort entries by id so `choosePuzzle`'s in-order selection stays deterministic.
- [x] 5.4 Make `solution` a memoizing getter so the library is not solved at module load.
- [x] 5.5 Confirm `npm run build` is clean and the bundle registers all 401 grids.

## 6. Documentation

- [x] 6.1 Add `openspec/specs/puzzle-library/spec.md` covering discovery, uniqueness, and technique-based grading.
- [x] 6.2 Record the 22 mismatched legacy puzzles by name, and note that deleting them orphans stored `puzzleId` references.
- [x] 6.3 Record the Expert chain-logic skew (73 of 88 generated vs 5 of 12 legacy) as a deliberate, revisitable choice.
