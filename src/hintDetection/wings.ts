import type { Candidates, HintResult } from "./types";
import { boxOf, isPeer, cellsSeeingAll } from "./utils";
import { computeConjugatePairs } from "../utils";
import type { CellState } from "../types";

/**
 * Collapse findings that share the same display location, OR-ing their
 * usefulness, then report count/usefulCount over the collapsed set so the two
 * numbers stay comparable (usefulCount <= count).
 */
function summarizeBoxSetFindings(
  findings: Array<{ boxIndices: number[]; useful: boolean }>
): HintResult {
  const byKey = new Map<string, { boxIndices: number[]; useful: boolean }>();
  for (const finding of findings) {
    const key = JSON.stringify(finding.boxIndices);
    const existing = byKey.get(key);
    if (existing) {
      existing.useful = existing.useful || finding.useful;
    } else {
      byKey.set(key, { boxIndices: finding.boxIndices, useful: finding.useful });
    }
  }
  const unique = Array.from(byKey.values());
  return {
    present: unique.length > 0,
    count: unique.length,
    usefulCount: unique.filter((f) => f.useful).length,
    locations: unique.map((f) => ({ type: "box-set", boxIndices: f.boxIndices })),
  };
}

export function detectXYWing(candidates: Candidates): HintResult {
  const seen = new Set<string>();
  const locations: Array<{ type: "wing-cells"; cells: Array<{ index: number; candidates: number[] }> }> = [];
  let usefulCount = 0;

  const bivalueCells: number[] = [];
  for (let i = 0; i < 81; i++) {
    if (candidates[i].length === 2) {
      bivalueCells.push(i);
    }
  }

  for (const pivotIdx of bivalueCells) {
    const [x, y] = candidates[pivotIdx];
    const pivotPeers = new Set<number>();
    for (let i = 0; i < 81; i++) {
      if (i !== pivotIdx && isPeer(i, pivotIdx)) {
        pivotPeers.add(i);
      }
    }

    for (const wing1Idx of bivalueCells.filter((i) => pivotPeers.has(i) && candidates[i].includes(x))) {
      if (candidates[wing1Idx].length !== 2) continue;
      const z1 = candidates[wing1Idx].find((d) => d !== x);
      if (!z1) continue;

      for (const wing2Idx of bivalueCells.filter((i) => pivotPeers.has(i) && candidates[i].includes(y))) {
        if (candidates[wing2Idx].length !== 2 || wing1Idx === wing2Idx) continue;
        const z2 = candidates[wing2Idx].find((d) => d !== y);
        if (!z2 || z1 !== z2) continue;

        const key = [pivotIdx, wing1Idx, wing2Idx].sort((a, b) => a - b).join(",");
        if (seen.has(key)) continue;
        seen.add(key);

        locations.push({
          type: "wing-cells",
          cells: [
            { index: pivotIdx, candidates: candidates[pivotIdx] },
            { index: wing1Idx, candidates: candidates[wing1Idx] },
            { index: wing2Idx, candidates: candidates[wing2Idx] },
          ],
        });

        // Useful only if the shared digit z can be removed from a cell that
        // sees both wings.
        if (cellsSeeingAll(candidates, z1, [wing1Idx, wing2Idx]).length > 0) {
          usefulCount++;
        }
      }
    }
  }

  return {
    present: locations.length > 0,
    count: locations.length,
    usefulCount,
    locations,
  };
}

export function detectXYZWing(candidates: Candidates): HintResult {
  const findings: Array<{ boxIndices: number[]; useful: boolean }> = [];

  const trivalueCells: number[] = [];
  const bivalueCells: number[] = [];

  for (let i = 0; i < 81; i++) {
    if (candidates[i].length === 3) {
      trivalueCells.push(i);
    } else if (candidates[i].length === 2) {
      bivalueCells.push(i);
    }
  }

  for (const pivotIdx of trivalueCells) {
    const [x, y, z] = candidates[pivotIdx];
    const pivotPeers = new Set<number>();
    for (let i = 0; i < 81; i++) {
      if (i !== pivotIdx && isPeer(i, pivotIdx)) {
        pivotPeers.add(i);
      }
    }

    for (const wing1Idx of bivalueCells.filter((i) => pivotPeers.has(i))) {
      if (!candidates[wing1Idx].includes(x) || !candidates[wing1Idx].includes(z)) continue;

      for (const wing2Idx of bivalueCells.filter((i) => pivotPeers.has(i) && i !== wing1Idx)) {
        if (!candidates[wing2Idx].includes(y) || !candidates[wing2Idx].includes(z)) continue;

        const boxes = [boxOf(pivotIdx), boxOf(wing1Idx), boxOf(wing2Idx)].sort((a, b) => a - b);
        // Useful only if z can be removed from a cell that sees the pivot and
        // both wings.
        const useful =
          cellsSeeingAll(candidates, z, [pivotIdx, wing1Idx, wing2Idx]).length > 0;
        findings.push({ boxIndices: boxes, useful });
      }
    }
  }

  return summarizeBoxSetFindings(findings);
}

export function detectWWing(candidates: Candidates, grid: CellState[]): HintResult {
  const findings: Array<{ boxIndices: number[]; useful: boolean }> = [];

  const bivalueCells: number[] = [];
  for (let i = 0; i < 81; i++) {
    if (candidates[i].length === 2) {
      bivalueCells.push(i);
    }
  }

  const conjugatePairs = computeConjugatePairs(grid);

  for (let i = 0; i < bivalueCells.length; i++) {
    for (let j = i + 1; j < bivalueCells.length; j++) {
      const cell1 = bivalueCells[i];
      const cell2 = bivalueCells[j];

      if (isPeer(cell1, cell2)) continue;

      if (!candidates[cell1].every((d) => candidates[cell2].includes(d))) continue;
      if (!candidates[cell2].every((d) => candidates[cell1].includes(d))) continue;

      const [x, y] = candidates[cell1];

      const cell1Peers = new Set<number>();
      for (let k = 0; k < 81; k++) {
        if (k !== cell1 && isPeer(k, cell1)) {
          cell1Peers.add(k);
        }
      }

      const cell2Peers = new Set<number>();
      for (let k = 0; k < 81; k++) {
        if (k !== cell2 && isPeer(k, cell2)) {
          cell2Peers.add(k);
        }
      }

      for (const conjugatePair of conjugatePairs) {
        const [c1, c2] = conjugatePair.cells;
        const digit = conjugatePair.digit;
        if (digit !== x && digit !== y) continue;

        const linked =
          (cell1Peers.has(c1) && cell2Peers.has(c2)) ||
          (cell1Peers.has(c2) && cell2Peers.has(c1));
        if (!linked) continue;

        // The strong link is on `digit`; the W-Wing removes the OTHER shared
        // digit from cells that see both bivalue cells.
        const eliminatedDigit = digit === x ? y : x;
        const useful =
          cellsSeeingAll(candidates, eliminatedDigit, [cell1, cell2]).length > 0;
        findings.push({ boxIndices: [boxOf(cell1), boxOf(cell2)], useful });
        break;
      }
    }
  }

  return summarizeBoxSetFindings(findings);
}
