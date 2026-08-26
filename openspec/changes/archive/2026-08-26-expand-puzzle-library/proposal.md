## Why

The game shipped with 45 puzzles — 11 easy, 11 medium, 11 hard, 12 expert — and their original source is no longer known. That is a handful of evenings of play before a regular player has seen everything, and `choosePuzzle` hands them out in file order, so the library empties predictably. We want roughly 100 puzzles per difficulty, from a source we control and can re-run.

Grading the existing 45 with a technique solver also exposed a problem worth fixing on the way in: the difficulty labels track **clue count**, not solving difficulty. All 11 Medium puzzles are solvable with singles alone, exactly like Easy, and Hard and Expert are close to indistinguishable — each is a mix of pair-level puzzles and chain-level puzzles. "Medium" currently means "Easy with 8 fewer clues."

## What Changes

- Add a **local puzzle generator** (`scripts/generatePuzzles.mjs`) that builds a random full grid, digs cells while verifying uniqueness after every removal, and grades the result by the hardest technique a solver actually needs.
- Grade difficulty by **technique tier** rather than clue count: Easy = singles, Medium = locked candidates/pairs, Hard = triples/X-Wing, Expert = quads/wings/Swordfish or chain logic. Clue counts stay inside the existing per-tier ranges so the boards still look familiar.
- Generate **355 new puzzles**, bringing every difficulty to 100 (plus the existing `easy-test` grid).
- Add a **validator** (`scripts/verifyPuzzles.mjs`, `npm run puzzles:verify`) that checks shape, single-solution uniqueness, cross-library duplicates, and folder-vs-graded-tier agreement.
- Replace the 46 hand-written JSON imports in `src/puzzleService.ts` with `import.meta.glob` discovery, so adding a puzzle is dropping a file in a folder.
- Compute each puzzle's **solution lazily** instead of solving the whole library at module load.
- **Leave the original 45 puzzles in place** and record their grading mismatches in the spec as known exceptions.

## Capabilities

### New Capabilities
- `puzzle-library`: How bundled puzzles are discovered and validated, how difficulty is defined in terms of solving technique, and which legacy puzzles are known not to meet that definition.

### Modified Capabilities
<!-- No existing capability's requirements change. Puzzle loading was not previously governed by a spec. -->

## Impact

- **Code**: `src/puzzleService.ts` rewritten around `import.meta.glob` with a memoized `solution` getter; public API (`getPuzzles`, `getPuzzleById`, `choosePuzzle`, `difficulties`) unchanged, so `App.tsx` and `importExportService.ts` are untouched.
- **Content**: 355 new files under `puzzles/{easy,medium,hard,expert}/`. Existing puzzle ids are preserved, so saved games and completion history keep resolving.
- **Tooling**: New `scripts/` directory; `npm run puzzles:generate` and `npm run puzzles:verify` added to `package.json`.
- **Bundle**: ~80 KB of additional raw JSON (436 KB total, 129 KB gzipped). Startup cost is unchanged because solutions are no longer precomputed.
- **Dependencies**: None — the generator is plain Node with no packages.
