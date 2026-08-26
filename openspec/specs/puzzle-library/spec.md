# puzzle-library Specification

## Purpose
Defines how the bundled puzzle library is organised, how a puzzle's difficulty is decided, and which existing puzzles are known not to satisfy that definition.

## Requirements
### Requirement: Puzzles are discovered from the puzzles directory
The system SHALL load every `*.json` grid found under `puzzles/<difficulty>/` and expose it as a playable puzzle, without requiring any per-file registration in source code. Each file SHALL contain exactly 81 integers in the range 0-9, where 0 marks an empty cell, and the file's basename SHALL be the puzzle's id. The folder name SHALL determine the puzzle's difficulty, with the single exception of `easy-test`, which lives beside the easy puzzles but belongs to the temporary `Test` difficulty.

A puzzle's solution SHALL be derived on first use rather than precomputed for the whole library, so that library size does not affect application startup time.

#### Scenario: Adding a puzzle file makes it playable
- **WHEN** a valid 81-entry JSON grid is added to `puzzles/hard/`
- **THEN** it is offered as a Hard puzzle with an id matching its filename
- **THEN** no source file needs to be edited for it to appear

#### Scenario: The test grid keeps its own difficulty
- **WHEN** the library is loaded
- **THEN** `easy-test` is exposed under the `Test` difficulty, not under Easy

### Requirement: Every puzzle has exactly one solution
Each bundled puzzle SHALL be solvable and SHALL admit exactly one solution. Duplicate grids SHALL NOT appear anywhere in the library.

#### Scenario: Library validation passes
- **WHEN** the library is validated (`npm run puzzles:verify`)
- **THEN** every grid is reported as having exactly one solution
- **THEN** no grid is reported as a duplicate of another

### Requirement: Difficulty is graded by the hardest technique required
A puzzle's difficulty SHALL be determined by the hardest solving technique a solver needs in order to finish it by logic alone, not by clue count. Clue counts are a secondary characteristic chosen to keep each tier visually familiar.

| Difficulty | Hardest technique required | Clue count |
| --- | --- | --- |
| Easy | naked and hidden singles only | 38 |
| Medium | locked candidates (pointing/claiming), naked or hidden pairs | 30 |
| Hard | naked or hidden triples, X-Wing | 23-27 |
| Expert | quads, XY-Wing, XYZ-Wing, Swordfish, or chain logic beyond those | 22-28 |

Difficulty tiers are cumulative: a puzzle belongs to the tier of the single hardest technique it demands, even if the rest of the solve is easier. A puzzle that cannot be finished with the techniques listed above (that is, one requiring chain logic) SHALL be classified as Expert.

#### Scenario: A puzzle needing one X-Wing is Hard, not Medium
- **WHEN** a puzzle can be solved with singles and pairs except for a single X-Wing step
- **THEN** it is classified as Hard

#### Scenario: Clue count alone does not set difficulty
- **WHEN** a puzzle has 30 clues but requires an XY-Wing
- **THEN** it is classified as Expert rather than Medium

### Requirement: Known legacy grading inconsistencies
The 45 puzzles that predate technique-based grading were filed by clue count alone, and some of them do not satisfy the difficulty definition above. These SHALL be treated as known exceptions rather than as counter-examples to the grading rule, and they are candidates for removal once the library no longer needs them.

Puzzles generated on or after 2026-08-26 all satisfy the grading rule and are not affected.

**Mismatched legacy puzzles:**

| Puzzle | Filed as | Actually requires |
| --- | --- | --- |
| `medium-0001` … `medium-0011` (all 11) | Medium | singles only (Easy) |
| `hard-0001`, `hard-0002`, `hard-0005`, `hard-0006`, `hard-0007`, `hard-0008`, `hard-0011` | Hard | pairs / locked candidates (Medium) |
| `hard-0003`, `hard-0004`, `hard-0009`, `hard-0010` | Hard | chain logic (Expert) |
| `expert-0001`, `expert-0005`, `expert-0008`, `expert-0009` | Expert | pairs / locked candidates (Medium) |

`easy-0001` … `easy-0011` and the remaining Expert legacy puzzles do match their folders.

Deleting any of these puzzles removes ids that saved games and completion history may reference, so removal SHALL account for stored records that point at a deleted id.

#### Scenario: A legacy puzzle plays below its labelled difficulty
- **WHEN** a player starts `medium-0004`
- **THEN** the puzzle is solvable with singles alone despite being offered as Medium
- **THEN** this is a known exception, not a defect in the grading rule

### Requirement: Expert difficulty skews toward chain logic
Within Expert, the generated puzzles are weighted more heavily toward chain logic than the legacy ones: 73 of the 88 generated Expert puzzles require chains, versus 5 of the 12 legacy ones. Expert therefore plays harder on average than it did before the library was expanded. This is a deliberate consequence of accepting any puzzle at or above the wing/fish tier, and MAY be rebalanced toward wings and Swordfish if Expert proves too punishing.

#### Scenario: Most Expert puzzles need more than a wing or a fish
- **WHEN** a player works through the Expert difficulty
- **THEN** the majority of puzzles cannot be finished with wings, quads, and Swordfish alone
- **THEN** the hint system's coloring and uniqueness detectors are the intended aid for those puzzles
