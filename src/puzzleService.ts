import type { Difficulty, Puzzle } from "./types";
import { solveSudoku } from "./utils";

// Every grid under puzzles/<difficulty>/ is bundled automatically, so adding a puzzle is just
// dropping a JSON file in the right folder (see scripts/generatePuzzles.mjs).
const grids = import.meta.glob<number[]>("../puzzles/*/*.json", { eager: true, import: "default" });

const difficultyByFolder: Record<string, Difficulty> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  expert: "Expert",
};

type PuzzleEntry = { id: string; difficulty: Difficulty; grid: number[] };

const entries: PuzzleEntry[] = Object.entries(grids)
  .flatMap(([path, grid]) => {
    const match = path.match(/\/puzzles\/([^/]+)\/([^/]+)\.json$/);
    if (!match) return [];
    const [, folder, id] = match;
    // The one-move test grid lives beside the easy puzzles but is its own difficulty.
    const difficulty = id === "easy-test" ? "Test" : difficultyByFolder[folder];
    return difficulty ? [{ id, difficulty, grid }] : [];
  })
  .sort((a, b) => a.id.localeCompare(b.id));

// Solving every bundled grid up front would cost hundreds of milliseconds at startup, so each
// solution is computed the first time it is read and then cached.
function toPuzzle({ id, difficulty, grid }: PuzzleEntry): Puzzle {
  let solution: number[] | null = null;
  return {
    id,
    difficulty,
    source: "initial-set",
    puzzle: grid,
    createdDate: "2026-05-13",
    get solution() {
      solution ??= solveSudoku(grid);
      return solution;
    },
  };
}

const puzzles = entries.map(toPuzzle);

export function getPuzzles(difficulty: Difficulty) {
  return puzzles.filter((puzzle) => puzzle.difficulty === difficulty);
}

export function getPuzzleById(id: string) {
  return puzzles.find((puzzle) => puzzle.id === id) ?? null;
}

export function choosePuzzle(difficulty: Difficulty, unavailablePuzzleIds: string[] = []): Puzzle | null {
  const matching = getPuzzles(difficulty);
  return matching.find((puzzle) => !unavailablePuzzleIds.includes(puzzle.id)) ?? null;
}

export const difficulties: Difficulty[] = ["Easy", "Medium", "Hard", "Expert", "Test"];
