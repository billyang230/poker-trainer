import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  assertChartIntegrity,
  comboCountOf,
  isInRange,
  normalizeHand,
  totalCombos,
  type RangeChart,
} from '../src/ranges';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadChart(id: string): RangeChart {
  const raw = readFileSync(join(root, 'content', 'ranges', `${id}.json`), 'utf8');
  return JSON.parse(raw) as RangeChart;
}

function loadIndex() {
  const raw = readFileSync(join(root, 'content', 'ranges', 'index.json'), 'utf8');
  return JSON.parse(raw) as {
    charts: Array<{ id: string; position: string; provisional: boolean }>;
  };
}

describe('normalizeHand', () => {
  it('keeps pairs and suited/offsuit in high-low order', () => {
    expect(normalizeHand('aa')).toBe('AA');
    expect(normalizeHand('AKs')).toBe('AKs');
    expect(normalizeHand('kao')).toBe('AKo');
    expect(normalizeHand('9Ts')).toBe('T9s');
  });

  it('rejects malformed strings', () => {
    expect(() => normalizeHand('AK')).toThrow();
    expect(() => normalizeHand('AKz')).toThrow();
    expect(() => normalizeHand('AAs')).toThrow();
  });
});

describe('combo counts', () => {
  it('uses 6/4/12 for pair/suited/offsuit', () => {
    expect(comboCountOf('AA')).toBe(6);
    expect(comboCountOf('AKs')).toBe(4);
    expect(comboCountOf('AKo')).toBe(12);
    expect(totalCombos(['AA', 'AKs', 'AKo'])).toBe(22);
  });
});

describe('6-max RFI charts', () => {
  const index = loadIndex();
  const utg = loadChart('rfi-6max-utg');
  const hj = loadChart('rfi-6max-hj');
  const co = loadChart('rfi-6max-co');
  const btn = loadChart('rfi-6max-btn');
  const sb = loadChart('rfi-6max-sb');

  it('lists five RFI positions and no BB chart', () => {
    expect(index.charts.map((c) => c.position)).toEqual(['UTG', 'HJ', 'CO', 'BTN', 'SB']);
  });

  it('marks only UTG as coach-confirmed', () => {
    expect(utg.provisional).toBe(false);
    expect(utg.source).toBe('coach-2026-12-06');
    expect(hj.provisional).toBe(true);
    expect(co.provisional).toBe(true);
    expect(btn.provisional).toBe(true);
    expect(sb.provisional).toBe(true);
  });

  it('checks integrity of every shipped chart', () => {
    for (const entry of index.charts) {
      assertChartIntegrity(loadChart(entry.id));
    }
  });

  it('includes the coach UTG set and excludes the first notch', () => {
    for (const hand of ['AA', '77', 'A2s', 'AKs', 'KTs', 'QJs', 'JTs', 'ATo', 'AKo', 'KQo']) {
      expect(isInRange(utg, hand), hand).toBe(true);
    }
    for (const hand of ['66', '22', 'A9o', 'KJo', 'K9s', 'QTs']) {
      expect(isInRange(utg, hand), hand).toBe(false);
    }
  });

  it('makes each later position a superset one notch looser', () => {
    const chain: Array<[RangeChart, RangeChart, string[]]> = [
      [utg, hj, hj.notchAdded ?? []],
      [hj, co, co.notchAdded ?? []],
      [co, btn, btn.notchAdded ?? []],
      [btn, sb, sb.notchAdded ?? []],
    ];
    for (const [tighter, looser, added] of chain) {
      for (const hand of tighter.hands) {
        expect(isInRange(looser, hand), `${looser.position} should include ${hand}`).toBe(true);
      }
      expect(added.length).toBeGreaterThan(0);
      for (const hand of added) {
        expect(isInRange(tighter, hand), `${tighter.position} should not include ${hand}`).toBe(false);
        expect(isInRange(looser, hand), `${looser.position} should include ${hand}`).toBe(true);
      }
    }
  });
});
