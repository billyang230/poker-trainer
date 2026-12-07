import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CHART_POSITIONS,
  CHART_RANGE_ID,
  chartPositionStats,
  earliestOpenGrid,
  earliestOpenPosition,
  nestingGaps,
  opensHand,
} from '../src/chart';
import {
  FOUR_BET_IP_BB,
  FOUR_BET_OOP_BB,
  ISO_BASE_BB,
  ISO_PER_LIMPER_BB,
  OPEN_SIZE_NON_SB_BB,
  OPEN_SIZE_SB_BB,
  THREE_BET_IP_MULT,
  THREE_BET_OOP_MULT,
} from '../src/constants';
import { comboCountOf, handAt, loadRangeFile } from '../src/ranges';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = loadRangeFile(
  JSON.parse(readFileSync(join(root, 'content', 'ranges', 'ranges.json'), 'utf8')) as unknown,
);

describe('earliestOpenPosition', () => {
  it('maps AA and other UTG opens to 1', () => {
    for (const hand of ['AA', 'AKs', 'AKo', 'KQo', 'KTs', '77', 'A2s', 'JTs']) {
      expect(earliestOpenPosition(file, hand), hand).toBe(1);
    }
  });

  it('uses the first opening position in UTG, HJ, CO, SB, BTN order', () => {
    expect(earliestOpenPosition(file, '66')).toBe(2);
    expect(earliestOpenPosition(file, 'KJo')).toBe(2);
    expect(earliestOpenPosition(file, 'Q9s')).toBe(2);
    expect(earliestOpenPosition(file, '98s')).toBe(2);
    expect(earliestOpenPosition(file, '22')).toBe(3);
    expect(earliestOpenPosition(file, 'A9o')).toBe(3);
    expect(earliestOpenPosition(file, 'A2o')).toBe(4);
    expect(earliestOpenPosition(file, 'K9o')).toBe(4);
    expect(earliestOpenPosition(file, '98o')).toBe(5);
    expect(earliestOpenPosition(file, '64s')).toBe(5);
  });

  it('returns null for hands folded in every RFI table (no number)', () => {
    for (const hand of ['32o', '72o', '83o', '42s', '53o']) {
      expect(earliestOpenPosition(file, hand), hand).toBeNull();
      for (const pos of CHART_POSITIONS) {
        expect(opensHand(file, pos, hand), `${pos} ${hand}`).toBe(false);
      }
    }
  });

  it('agrees with ranges.json on every cell', () => {
    const grid = earliestOpenGrid(file);
    expect(grid).toHaveLength(13);
    expect(grid.flat()).toHaveLength(169);
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 13; col++) {
        const hand = handAt(row, col);
        let expected: number | null = null;
        for (let i = 0; i < CHART_POSITIONS.length; i++) {
          if (opensHand(file, CHART_POSITIONS[i]!, hand)) {
            expected = i + 1;
            break;
          }
        }
        expect(grid[row]![col], hand).toBe(expected);
        expect(earliestOpenPosition(file, hand), hand).toBe(expected);
      }
    }
  });
});

describe('chartPositionStats vs ranges.json', () => {
  const stats = chartPositionStats(file);

  it('keeps official percentages and combos from the RFI tables', () => {
    const expected = {
      UTG: { combos: 176, pct: 13.3 },
      HJ: { combos: 218, pct: 16.4 },
      CO: { combos: 354, pct: 26.7 },
      SB: { combos: 506, pct: 38.2 },
      BTN: { combos: 558, pct: 42.1 },
    } as const;
    for (const row of stats) {
      const chart = file.ranges[CHART_RANGE_ID[row.pos]]!;
      expect(row.officialCombos).toBe(chart.combos.R);
      expect(row.officialPct).toBe(chart.pct.R);
      expect(row.officialCombos).toBe(expected[row.pos].combos);
      expect(row.officialPct).toBe(expected[row.pos].pct);
      expect(row.n).toBe(CHART_POSITIONS.indexOf(row.pos) + 1);
    }
  });

  it('counts numbered cells per position as the set difference of RFI open lists', () => {
    const numbered: Record<number, string[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 13; col++) {
        const hand = handAt(row, col);
        const n = earliestOpenPosition(file, hand);
        if (n) numbered[n]!.push(hand);
      }
    }
    let foldCells = 0;
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 13; col++) {
        if (earliestOpenPosition(file, handAt(row, col)) === null) foldCells += 1;
      }
    }
    expect(foldCells).toBe(169 - 87);
    const earlier = new Set<string>();
    for (const row of stats) {
      const official = [...(file.ranges[row.rangeId]!.actions.R ?? [])].sort();
      const exclusive = official.filter((h) => !earlier.has(h));
      expect(row.exclusiveHands).toEqual(exclusive);
      expect(row.exclusiveCells).toBe(exclusive.length);
      expect(row.exclusiveCombos).toBe(exclusive.reduce((n, h) => n + comboCountOf(h), 0));
      expect([...numbered[row.n]!].sort()).toEqual(exclusive);
      for (const h of official) earlier.add(h);
    }
    expect(stats.map((s) => s.exclusiveCells)).toEqual([30, 8, 20, 18, 11]);
    expect(stats.map((s) => s.exclusiveCombos)).toEqual([176, 42, 136, 152, 52]);
    expect(stats.at(-1)!.exclusiveCells + stats.slice(0, -1).reduce((n, s) => n + s.exclusiveCells, 0)).toBe(
      file.ranges.RFI_BTN!.actions.R!.length,
    );
  });

  it('finds no nesting gaps in this numbering order on the official file', () => {
    // UTG ⊂ HJ ⊂ CO ⊂ SB ⊂ BTN（比規格明列的 UTG ⊂ HJ ⊂ CO ⊂ BTN 且 SB ⊂ BTN 更緊）。
    expect(nestingGaps(file)).toEqual([]);
  });
});

describe('bet sizes from course spec §0', () => {
  it('keeps the documented open, iso, 3bet and 4bet numbers', () => {
    expect(OPEN_SIZE_NON_SB_BB).toBe(2.5);
    expect(OPEN_SIZE_SB_BB).toBe(3);
    expect(ISO_BASE_BB).toBe(4);
    expect(ISO_PER_LIMPER_BB).toBe(1);
    expect(THREE_BET_IP_MULT).toBe(3);
    expect(THREE_BET_OOP_MULT).toBe(4);
    expect(OPEN_SIZE_NON_SB_BB * THREE_BET_IP_MULT).toBe(7.5);
    expect(OPEN_SIZE_NON_SB_BB * THREE_BET_OOP_MULT).toBe(10);
    expect(FOUR_BET_IP_BB).toBe(22);
    expect(FOUR_BET_OOP_BB).toBe(24);
  });
});
