// Generates uniquely-solvable Sudoku puzzles and files them into puzzles/<difficulty>/.
// Difficulty is decided by the hardest solving technique a human needs, not by clue count
// alone, so the tiers line up with the hint engine in src/hintDetection.
//
// Usage: node scripts/generatePuzzles.mjs [--target 100] [--seed 20260826]

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const ALL = 0x1ff;
const bit = (d) => 1 << (d - 1);
const popcount = (m) => {
  let c = 0;
  while (m) {
    m &= m - 1;
    c++;
  }
  return c;
};
const digitsOf = (m) => {
  const out = [];
  for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d);
  return out;
};
const lowestDigit = (m) => 32 - Math.clz32(m & -m);

const rows = [];
const cols = [];
const boxes = [];
for (let i = 0; i < 9; i++) {
  rows.push([]);
  cols.push([]);
  boxes.push([]);
}
for (let i = 0; i < 81; i++) {
  const r = Math.floor(i / 9);
  const c = i % 9;
  const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
  rows[r].push(i);
  cols[c].push(i);
  boxes[b].push(i);
}
const units = [...rows, ...cols, ...boxes];
const rowOf = (i) => Math.floor(i / 9);
const colOf = (i) => i % 9;
const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
const peers = Array.from({ length: 81 }, (_, i) => {
  const set = new Set([...rows[rowOf(i)], ...cols[colOf(i)], ...boxes[boxOf(i)]]);
  set.delete(i);
  return [...set];
});

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// --- brute-force solver, used for uniqueness checks and for building full grids ---

export function countSolutions(grid, limit = 2, rand = null) {
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  for (let i = 0; i < 81; i++) {
    const v = grid[i];
    if (!v) continue;
    const b = bit(v);
    if (rowMask[rowOf(i)] & b || colMask[colOf(i)] & b || boxMask[boxOf(i)] & b) {
      return { count: 0, solution: null };
    }
    rowMask[rowOf(i)] |= b;
    colMask[colOf(i)] |= b;
    boxMask[boxOf(i)] |= b;
  }

  const work = grid.slice();
  let found = 0;
  let firstSolution = null;

  const recurse = () => {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (work[i]) continue;
      const mask = ALL & ~(rowMask[rowOf(i)] | colMask[colOf(i)] | boxMask[boxOf(i)]);
      const count = popcount(mask);
      if (count === 0) return false;
      if (count < bestCount) {
        best = i;
        bestMask = mask;
        bestCount = count;
        if (count === 1) break;
      }
    }
    if (best === -1) {
      found++;
      if (!firstSolution) firstSolution = work.slice();
      return found >= limit;
    }
    const candidates = digitsOf(bestMask);
    if (rand) shuffle(candidates, rand);
    for (const d of candidates) {
      const b = bit(d);
      work[best] = d;
      rowMask[rowOf(best)] |= b;
      colMask[colOf(best)] |= b;
      boxMask[boxOf(best)] |= b;
      const stop = recurse();
      work[best] = 0;
      rowMask[rowOf(best)] &= ~b;
      colMask[colOf(best)] &= ~b;
      boxMask[boxOf(best)] &= ~b;
      if (stop) return true;
    }
    return false;
  };

  recurse();
  return { count: found, solution: firstSolution };
}

const generateFull = (rand) => countSolutions(new Array(81).fill(0), 1, rand).solution;

// --- human-technique grader ---
// Tier 1: naked/hidden singles                  -> Easy
// Tier 2: locked candidates, pairs              -> Medium
// Tier 3: triples, X-Wing                       -> Hard
// Tier 4: quads, Swordfish, XY-Wing, XYZ-Wing   -> Expert

function makeState(puzzle) {
  const grid = puzzle.slice();
  const cand = new Int32Array(81).fill(ALL);
  for (let i = 0; i < 81; i++) if (grid[i]) cand[i] = 0;
  for (let i = 0; i < 81; i++) {
    if (!grid[i]) continue;
    const b = bit(grid[i]);
    for (const p of peers[i]) cand[p] &= ~b;
  }
  return { grid, cand };
}

function assign(state, index, digit) {
  state.grid[index] = digit;
  state.cand[index] = 0;
  const b = bit(digit);
  for (const p of peers[index]) state.cand[p] &= ~b;
}

function nakedSingle(state) {
  for (let i = 0; i < 81; i++) {
    if (state.grid[i] || popcount(state.cand[i]) !== 1) continue;
    assign(state, i, lowestDigit(state.cand[i]));
    return true;
  }
  return false;
}

function hiddenSingle(state) {
  for (const unit of units) {
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      let spot = -1;
      let count = 0;
      let placed = false;
      for (const i of unit) {
        if (state.grid[i] === d) {
          placed = true;
          break;
        }
        if (state.cand[i] & b) {
          spot = i;
          count++;
        }
      }
      if (placed || count !== 1) continue;
      assign(state, spot, d);
      return true;
    }
  }
  return false;
}

function eliminate(state, cells, mask) {
  let changed = false;
  for (const i of cells) {
    if (state.grid[i] || !(state.cand[i] & mask)) continue;
    state.cand[i] &= ~mask;
    changed = true;
  }
  return changed;
}

function lockedCandidates(state) {
  for (let d = 1; d <= 9; d++) {
    const b = bit(d);
    for (let box = 0; box < 9; box++) {
      const cells = boxes[box].filter((i) => state.cand[i] & b);
      if (cells.length < 2) continue;
      const r = rowOf(cells[0]);
      const c = colOf(cells[0]);
      // Pointing: the digit is confined to one line inside the box.
      if (cells.every((i) => rowOf(i) === r) && eliminate(state, rows[r].filter((i) => boxOf(i) !== box), b)) return true;
      if (cells.every((i) => colOf(i) === c) && eliminate(state, cols[c].filter((i) => boxOf(i) !== box), b)) return true;
    }
    for (const line of [...rows, ...cols]) {
      const cells = line.filter((i) => state.cand[i] & b);
      if (cells.length < 2) continue;
      const box = boxOf(cells[0]);
      // Claiming: the digit is confined to one box inside the line.
      if (cells.every((i) => boxOf(i) === box) && eliminate(state, boxes[box].filter((i) => !line.includes(i)), b)) return true;
    }
  }
  return false;
}

function combinations(items, size) {
  const out = [];
  const walk = (start, chosen) => {
    if (chosen.length === size) {
      out.push(chosen.slice());
      return;
    }
    for (let i = start; i < items.length; i++) {
      chosen.push(items[i]);
      walk(i + 1, chosen);
      chosen.pop();
    }
  };
  walk(0, []);
  return out;
}

function nakedSubset(state, size) {
  for (const unit of units) {
    const open = unit.filter((i) => !state.grid[i] && popcount(state.cand[i]) > 1 && popcount(state.cand[i]) <= size);
    if (open.length <= size) continue;
    for (const combo of combinations(open, size)) {
      let mask = 0;
      for (const i of combo) mask |= state.cand[i];
      if (popcount(mask) !== size) continue;
      if (eliminate(state, unit.filter((i) => !combo.includes(i)), mask)) return true;
    }
  }
  return false;
}

function hiddenSubset(state, size) {
  for (const unit of units) {
    const open = unit.filter((i) => !state.grid[i]);
    const live = [];
    for (let d = 1; d <= 9; d++) {
      const spots = open.filter((i) => state.cand[i] & bit(d));
      if (spots.length >= 2 && spots.length <= size) live.push({ d, spots });
    }
    if (live.length < size) continue;
    for (const combo of combinations(live, size)) {
      const cells = new Set();
      let mask = 0;
      for (const { d, spots } of combo) {
        mask |= bit(d);
        for (const i of spots) cells.add(i);
      }
      if (cells.size !== size) continue;
      let changed = false;
      for (const i of cells) {
        if (state.cand[i] & ~mask) {
          state.cand[i] &= mask;
          changed = true;
        }
      }
      if (changed) return true;
    }
  }
  return false;
}

function basicFish(state, size) {
  for (let d = 1; d <= 9; d++) {
    const b = bit(d);
    for (const [lines, crossLines, indexOf] of [
      [rows, cols, colOf],
      [cols, rows, rowOf],
    ]) {
      const withSpots = [];
      for (let n = 0; n < 9; n++) {
        const spots = lines[n].filter((i) => state.cand[i] & b);
        if (spots.length >= 2 && spots.length <= size) withSpots.push({ spots });
      }
      if (withSpots.length < size) continue;
      for (const combo of combinations(withSpots, size)) {
        const crossSet = new Set();
        for (const { spots } of combo) for (const i of spots) crossSet.add(indexOf(i));
        if (crossSet.size !== size) continue;
        const covered = new Set(combo.flatMap(({ spots }) => spots));
        const targets = [...crossSet].flatMap((n) => crossLines[n]).filter((i) => !covered.has(i));
        if (eliminate(state, targets, b)) return true;
      }
    }
  }
  return false;
}

function xyWing(state) {
  const bivalue = [];
  for (let i = 0; i < 81; i++) if (!state.grid[i] && popcount(state.cand[i]) === 2) bivalue.push(i);
  for (const pivot of bivalue) {
    const [x, y] = digitsOf(state.cand[pivot]);
    const wings = bivalue.filter((i) => i !== pivot && peers[pivot].includes(i));
    for (const wingX of wings) {
      if (state.cand[wingX] === state.cand[pivot] || !(state.cand[wingX] & bit(x))) continue;
      const z = digitsOf(state.cand[wingX] & ~bit(x))[0];
      if (z === undefined || z === y) continue;
      for (const wingY of wings) {
        if (wingY === wingX || state.cand[wingY] !== (bit(y) | bit(z))) continue;
        const targets = peers[wingX].filter((i) => i !== pivot && peers[wingY].includes(i));
        if (eliminate(state, targets, bit(z))) return true;
      }
    }
  }
  return false;
}

function xyzWing(state) {
  for (let pivot = 0; pivot < 81; pivot++) {
    if (state.grid[pivot] || popcount(state.cand[pivot]) !== 3) continue;
    const wings = peers[pivot].filter(
      (i) => !state.grid[i] && popcount(state.cand[i]) === 2 && (state.cand[i] & state.cand[pivot]) === state.cand[i],
    );
    for (const [a, b] of combinations(wings, 2)) {
      const shared = state.cand[a] & state.cand[b];
      if (popcount(shared) !== 1 || (state.cand[a] | state.cand[b]) !== state.cand[pivot]) continue;
      const targets = peers[a].filter((i) => i !== pivot && peers[b].includes(i) && peers[pivot].includes(i));
      if (eliminate(state, targets, shared)) return true;
    }
  }
  return false;
}

const TECHNIQUES = [
  { tier: 1, run: nakedSingle },
  { tier: 1, run: hiddenSingle },
  { tier: 2, run: lockedCandidates },
  { tier: 2, run: (s) => nakedSubset(s, 2) },
  { tier: 2, run: (s) => hiddenSubset(s, 2) },
  { tier: 3, run: (s) => nakedSubset(s, 3) },
  { tier: 3, run: (s) => hiddenSubset(s, 3) },
  { tier: 3, run: (s) => basicFish(s, 2) },
  { tier: 4, run: (s) => nakedSubset(s, 4) },
  { tier: 4, run: (s) => hiddenSubset(s, 4) },
  { tier: 4, run: xyWing },
  { tier: 4, run: xyzWing },
  { tier: 4, run: (s) => basicFish(s, 3) },
];

// Returns the highest tier the puzzle demands, or null when these techniques cannot finish it.
export function gradeTier(puzzle) {
  const state = makeState(puzzle);
  let hardest = 1;
  for (;;) {
    if (state.grid.every((v) => v)) return hardest;
    const technique = TECHNIQUES.find((t) => t.run(state));
    if (!technique) return null;
    if (technique.tier > hardest) hardest = technique.tier;
  }
}

// --- puzzle construction ---

function dig(full, targetClues, rand) {
  const puzzle = full.slice();
  let clues = 81;
  for (const i of shuffle([...Array(81).keys()], rand)) {
    if (clues <= targetClues) break;
    const saved = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, 2).count === 1) clues--;
    else puzzle[i] = saved;
  }
  return clues === targetClues ? puzzle : null;
}

// Expert accepts `null` too: those puzzles need chains beyond this technique set, which the
// app's hint engine covers with coloring/uniqueness.
export const TIERS = {
  easy: { tiers: [1], clues: () => 38 },
  medium: { tiers: [2], clues: () => 30 },
  hard: { tiers: [3], clues: (rand) => 23 + Math.floor(rand() * 5) },
  expert: { tiers: [4, null], clues: (rand) => 22 + Math.floor(rand() * 7) },
};

// Rejection-samples until a dug grid lands in the requested tier.
export function generateGraded(name, rand = Math.random) {
  const spec = TIERS[name];
  for (let attempts = 1; ; attempts++) {
    const puzzle = dig(generateFull(rand), spec.clues(rand), rand);
    if (puzzle && spec.tiers.includes(gradeTier(puzzle))) return { puzzle, attempts };
  }
}

// Importable as a library (see checkGrading.mjs); only generate when run directly.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) generate();

function generate() {
const args = process.argv.slice(2);
const argValue = (flag, fallback) => {
  const at = args.indexOf(flag);
  return at === -1 ? fallback : Number(args[at + 1]);
};
const target = argValue("--target", 100);
const rand = mulberry32(argValue("--seed", 20260826));
const puzzlesDir = fileURLToPath(new URL("../puzzles/", import.meta.url));

for (const [name, spec] of Object.entries(TIERS)) {
  const dir = join(puzzlesDir, name);
  const existing = readdirSync(dir).filter((f) => /^[a-z]+-\d+\.json$/.test(f));
  const seen = new Set(existing.map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")).join("")));
  let next = existing.reduce((max, f) => Math.max(max, Number(f.match(/-(\d+)\.json$/)[1])), 0);
  const needed = Math.max(0, target - existing.length);
  let made = 0;

  while (made < needed) {
    const { puzzle } = generateGraded(name, rand);
    const key = puzzle.join("");
    if (seen.has(key)) continue;
    seen.add(key);
    next++;
    made++;
    writeFileSync(join(dir, `${name}-${String(next).padStart(4, "0")}.json`), `${JSON.stringify(puzzle, null, 2)}\n`);
    if (made % 10 === 0) process.stdout.write(`  ${name}: ${made}/${needed}\n`);
  }
  console.log(`${name}: wrote ${made} new puzzles (${existing.length + made} total)`);
}
}
