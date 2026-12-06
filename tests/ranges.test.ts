import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RAKE_PCT } from '../src/constants';
import {
  ACTION_CODES,
  EXPECTED_COMBOS,
  RANGE_IDS,
  RANK_ORDER,
  actionFor,
  comboCountOf,
  computeBorderline,
  handAt,
  loadRangeFile,
  parseRangeFile,
  RangeValidationError,
  type ActionCode,
  type RangeFile,
} from '../src/ranges';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(
  readFileSync(join(root, 'content', 'ranges', 'ranges.json'), 'utf8'),
) as unknown;

describe('RAKE_PCT', () => {
  it('is 5% as a tunable constant (spec §0)', () => {
    expect(RAKE_PCT).toBe(0.05);
  });
});

describe('ranges.json (§6.2 / ch.7.1)', () => {
  const file = loadRangeFile(raw);

  it('matches the §6.2 top-level schema', () => {
    expect(file.version).toBe('1.0');
    expect(file.rank_order).toBe(RANK_ORDER);
    expect(file.rank_order).toHaveLength(13);
    expect(Object.keys(file.ranges)).toEqual([...RANGE_IDS]);
  });

  it('gives every range a 13×13 matrix of 169 valid action codes', () => {
    for (const id of RANGE_IDS) {
      const chart = file.ranges[id]!;
      expect(chart.matrix, id).toHaveLength(13);
      expect(chart.matrix.flat(), id).toHaveLength(169);
      for (const cell of chart.matrix.flat()) {
        expect(ACTION_CODES, `${id} ${cell}`).toContain(cell);
      }
    }
  });

  it('keeps matrix cells and action lists in two-way sync, with no overlapping hands', () => {
    for (const id of RANGE_IDS) {
      const chart = file.ranges[id]!;
      const seen = new Set<string>();
      for (let i = 0; i < 13; i++) {
        for (let j = 0; j < 13; j++) {
          const hand = handAt(i, j);
          const code = chart.matrix[i]![j] as ActionCode;
          expect(actionFor(chart, hand), `${id} ${hand}`).toBe(code);
          if (code !== 'F') {
            expect(seen.has(hand), `${id} duplicate ${hand}`).toBe(false);
            seen.add(hand);
          }
        }
      }
    }
  });

  it('matches combo counts in §3.1 and 1326 combos per matrix', () => {
    for (const id of RANGE_IDS) {
      const chart = file.ranges[id]!;
      const total = chart.matrix.flat().reduce((n, _c, idx) => {
        const i = Math.floor(idx / 13);
        const j = idx % 13;
        return n + comboCountOf(handAt(i, j));
      }, 0);
      expect(total, id).toBe(1326);
      for (const [code, expected] of Object.entries(EXPECTED_COMBOS[id])) {
        const hands = chart.actions[code as ActionCode] ?? [];
        expect(hands.reduce((n, h) => n + comboCountOf(h), 0), `${id} ${code}`).toBe(expected);
        expect(chart.combos[code as ActionCode], `${id} ${code}`).toBe(expected);
      }
    }
  });

  it('keeps RFI subsets UTG ⊂ HJ ⊂ CO ⊂ BTN and SB ⊂ BTN', () => {
    const r = (id: (typeof RANGE_IDS)[number]) => new Set(file.ranges[id]!.actions.R);
    const utg = r('RFI_UTG');
    const hj = r('RFI_HJ');
    const co = r('RFI_CO');
    const btn = r('RFI_BTN');
    const sb = r('RFI_SB');
    expect([...utg].every((h) => hj.has(h))).toBe(true);
    expect([...hj].every((h) => co.has(h))).toBe(true);
    expect([...co].every((h) => btn.has(h))).toBe(true);
    expect([...sb].every((h) => btn.has(h))).toBe(true);
    expect(utg.size).toBe(30);
    expect(hj.size).toBeGreaterThan(utg.size);
  });

  it('includes the coach UTG list (77+, A2s–AKs, KQs/KJs/KTs/QJs/JTs, ATo+, KQo)', () => {
    const utg = file.ranges.RFI_UTG!;
    for (const hand of ['AA', '77', 'A2s', 'AKs', 'KTs', 'QJs', 'JTs', 'ATo', 'AKo', 'KQo']) {
      expect(actionFor(utg, hand), hand).toBe('R');
    }
    for (const hand of ['66', '22', 'A9o', 'KJo', 'K9s', 'Q9s', '98s']) {
      expect(actionFor(utg, hand), hand).toBe('F');
    }
    expect(actionFor(file.ranges.RFI_HJ!, '66')).toBe('R');
    expect(actionFor(file.ranges.RFI_HJ!, 'KJo')).toBe('R');
  });

  it('stores borderline cells that match the §0.2 neighbor rule', () => {
    for (const id of RANGE_IDS) {
      const chart = file.ranges[id]!;
      expect([...chart.borderline].sort()).toEqual([...computeBorderline(chart.matrix)].sort());
    }
  });
});

describe('validator rejects broken files', () => {
  it('throws when a matrix is not 13×13', () => {
    const broken = structuredClone(raw) as RangeFile;
    broken.ranges.RFI_UTG!.matrix = broken.ranges.RFI_UTG!.matrix.slice(0, 12);
    expect(() => loadRangeFile(broken)).toThrow(RangeValidationError);
  });

  it('throws when an action list disagrees with the matrix', () => {
    const broken = structuredClone(raw) as RangeFile;
    broken.ranges.RFI_UTG!.actions.R = (broken.ranges.RFI_UTG!.actions.R ?? []).filter((h) => h !== 'KQo');
    expect(() => loadRangeFile(broken)).toThrow(RangeValidationError);
  });

  it('parses schema but validate still runs via loadRangeFile', () => {
    const file = parseRangeFile(raw);
    expect(file.ranges.RFI_UTG).toBeDefined();
  });
});
