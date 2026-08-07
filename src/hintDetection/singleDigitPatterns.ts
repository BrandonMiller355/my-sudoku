import type { Candidates, HintResult } from "./types";
import { indicesInRow, indicesInCol, rowOf, colOf, boxOf, cellsSeeingAll } from "./utils";
import { computeConjugatePairs } from "../utils";
import type { CellState } from "../types";

/**
 * Collapse single-digit findings that share the same display location
 * ({digit, boxIndex}), OR-ing usefulness, so count and usefulCount stay
 * comparable (usefulCount <= count).
 */
function summarizeSingleDigitFindings(
  findings: Array<{ digit: number; boxIndex: number; useful: boolean }>
): HintResult {
  const byKey = new Map<string, { digit: number; boxIndex: number; useful: boolean }>();
  for (const finding of findings) {
    const key = `${finding.digit}:${finding.boxIndex}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.useful = existing.useful || finding.useful;
    } else {
      byKey.set(key, { ...finding });
    }
  }
  const unique = Array.from(byKey.values());
  return {
    present: unique.length > 0,
    count: unique.length,
    usefulCount: unique.filter((f) => f.useful).length,
    locations: unique.map((f) => ({
      type: "single-digit",
      digit: f.digit,
      boxIndex: f.boxIndex,
    })),
  };
}

export function detectSkyscraper(candidates: Candidates): HintResult {
  const findings: Array<{ digit: number; boxIndex: number; useful: boolean }> = [];

  for (const digit of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    for (let row1 = 0; row1 < 9; row1++) {
      const cells1 = indicesInRow(row1).filter((i) => candidates[i].includes(digit));
      if (cells1.length !== 2) continue;

      for (let row2 = row1 + 1; row2 < 9; row2++) {
        const cells2 = indicesInRow(row2).filter((i) => candidates[i].includes(digit));
        if (cells2.length !== 2) continue;

        const cols1 = [colOf(cells1[0]), colOf(cells1[1])];
        const cols2 = [colOf(cells2[0]), colOf(cells2[1])];

        for (let i = 0; i < 2; i++) {
          for (let j = 0; j < 2; j++) {
            if (cols1[i] === cols2[j]) {
              const otherCol1 = cols1[1 - i];
              const otherCol2 = cols2[1 - j];
              if (otherCol1 !== otherCol2) {
                // The two "roof" cells are the ends not on the shared column;
                // the skyscraper removes the digit from cells seeing both.
                const roof1 = cells1[1 - i];
                const roof2 = cells2[1 - j];
                const useful = cellsSeeingAll(candidates, digit, [roof1, roof2]).length > 0;
                for (const cell of [cells1[0], cells1[1], cells2[0], cells2[1]]) {
                  findings.push({ digit, boxIndex: boxOf(cell), useful });
                }
              }
            }
          }
        }
      }
    }

    for (let col1 = 0; col1 < 9; col1++) {
      const cells1 = indicesInCol(col1).filter((i) => candidates[i].includes(digit));
      if (cells1.length !== 2) continue;

      for (let col2 = col1 + 1; col2 < 9; col2++) {
        const cells2 = indicesInCol(col2).filter((i) => candidates[i].includes(digit));
        if (cells2.length !== 2) continue;

        const rows1 = [rowOf(cells1[0]), rowOf(cells1[1])];
        const rows2 = [rowOf(cells2[0]), rowOf(cells2[1])];

        for (let i = 0; i < 2; i++) {
          for (let j = 0; j < 2; j++) {
            if (rows1[i] === rows2[j]) {
              const otherRow1 = rows1[1 - i];
              const otherRow2 = rows2[1 - j];
              if (otherRow1 !== otherRow2) {
                const roof1 = cells1[1 - i];
                const roof2 = cells2[1 - j];
                const useful = cellsSeeingAll(candidates, digit, [roof1, roof2]).length > 0;
                for (const cell of [cells1[0], cells1[1], cells2[0], cells2[1]]) {
                  findings.push({ digit, boxIndex: boxOf(cell), useful });
                }
              }
            }
          }
        }
      }
    }
  }

  return summarizeSingleDigitFindings(findings);
}

export function detect2StringKite(candidates: Candidates): HintResult {
  const findings: Array<{ digit: number; boxIndex: number; useful: boolean }> = [];

  for (const digit of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    for (let row = 0; row < 9; row++) {
      const cellsInRow = indicesInRow(row).filter((i) => candidates[i].includes(digit));
      if (cellsInRow.length !== 2) continue;

      for (let col = 0; col < 9; col++) {
        const cellsInCol = indicesInCol(col).filter((i) => candidates[i].includes(digit));
        if (cellsInCol.length !== 2) continue;

        for (const rowCell of cellsInRow) {
          for (const colCell of cellsInCol) {
            if (boxOf(rowCell) === boxOf(colCell)) {
              // Free ends of the two strings; the kite removes the digit from
              // the cell that sees both of them.
              const rowEnd = cellsInRow.find((c) => c !== rowCell);
              const colEnd = cellsInCol.find((c) => c !== colCell);
              let useful = false;
              if (rowEnd !== undefined && colEnd !== undefined) {
                useful = cellsSeeingAll(candidates, digit, [rowEnd, colEnd]).length > 0;
              }
              findings.push({ digit, boxIndex: boxOf(rowCell), useful });
            }
          }
        }
      }
    }
  }

  return summarizeSingleDigitFindings(findings);
}

export function detectEmptyRectangle(candidates: Candidates, grid: CellState[]): HintResult {
  const findings: Array<{ digit: number; boxIndex: number; useful: boolean }> = [];

  const conjugatePairs = computeConjugatePairs(grid);

  for (const digit of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    for (let box = 0; box < 9; box++) {
      const boxRow = Math.floor(box / 3);
      const boxCol = box % 3;
      const boxIndices = Array.from({ length: 81 }, (_, i) => i).filter(
        (i) =>
          Math.floor(Math.floor(i / 9) / 3) === boxRow &&
          Math.floor((i % 9) / 3) === boxCol
      );

      const cellsWithDigit = boxIndices.filter((i) => candidates[i].includes(digit));
      if (cellsWithDigit.length === 0) continue;

      const rows = new Set(cellsWithDigit.map((i) => Math.floor(i / 9)));
      const cols = new Set(cellsWithDigit.map((i) => i % 9));

      // Empty-rectangle elimination geometry is intricate and this detector
      // uses a loose structural test, so we conservatively treat every
      // detected instance as useful rather than risk labelling a real
      // elimination as useless.
      if (rows.size === 1 && cols.size > 1 && rows.size * cols.size === cellsWithDigit.length) {
        const row = Array.from(rows)[0];
        for (const conjugatePair of conjugatePairs) {
          if (conjugatePair.digit !== digit) continue;
          if (conjugatePair.unit.type !== "row") continue;
          if (conjugatePair.unit.index !== row) continue;

          findings.push({ digit, boxIndex: box, useful: true });
          break;
        }
      }

      if (cols.size === 1 && rows.size > 1 && rows.size * cols.size === cellsWithDigit.length) {
        const col = Array.from(cols)[0];
        for (const conjugatePair of conjugatePairs) {
          if (conjugatePair.digit !== digit) continue;
          if (conjugatePair.unit.type !== "col") continue;
          if (conjugatePair.unit.index !== col) continue;

          findings.push({ digit, boxIndex: box, useful: true });
          break;
        }
      }
    }
  }

  return summarizeSingleDigitFindings(findings);
}
