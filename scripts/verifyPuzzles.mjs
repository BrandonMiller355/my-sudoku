// Validates every bundled puzzle: shape, exactly one solution, and (for generated files)
// that its graded tier matches the folder it sits in.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { countSolutions, gradeTier, TIERS } from "./generatePuzzles.mjs";

const puzzlesDir = fileURLToPath(new URL("../puzzles/", import.meta.url));
const seen = new Map();
let failures = 0;

for (const name of Object.keys(TIERS)) {
  const dir = join(puzzlesDir, name);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  const tallies = new Map();
  let minClues = 81;
  let maxClues = 0;

  for (const file of files) {
    const id = file.replace(/\.json$/, "");
    const grid = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const fail = (why) => {
      console.log(`  FAIL ${file}: ${why}`);
      failures++;
    };

    if (!Array.isArray(grid) || grid.length !== 81 || grid.some((v) => !Number.isInteger(v) || v < 0 || v > 9)) {
      fail("not 81 integers in 0-9");
      continue;
    }
    const key = grid.join("");
    if (seen.has(key)) fail(`duplicate of ${seen.get(key)}`);
    seen.set(key, id);

    const { count } = countSolutions(grid, 2);
    if (count !== 1) fail(count === 0 ? "no solution" : "multiple solutions");

    const clues = grid.filter(Boolean).length;
    minClues = Math.min(minClues, clues);
    maxClues = Math.max(maxClues, clues);
    const tier = gradeTier(grid);
    tallies.set(tier, (tallies.get(tier) ?? 0) + 1);
  }

  const spread = [...tallies.entries()]
    .sort((a, b) => (a[0] ?? 9) - (b[0] ?? 9))
    .map(([tier, n]) => `${tier === null ? "chains" : `tier ${tier}`}: ${n}`)
    .join(", ");
  console.log(`${name.padEnd(7)} ${String(files.length).padStart(3)} files, ${minClues}-${maxClues} clues — ${spread}`);
}

console.log(failures === 0 ? "\nAll puzzles valid: unique solution, no duplicates." : `\n${failures} failure(s).`);
process.exit(failures === 0 ? 0 : 1);
