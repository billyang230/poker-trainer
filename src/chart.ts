/** 6-max 起手牌總表：每格「最早可開牌位置」，只依 RFI 表推導。 */

import { RANK_ORDER, actionFor, comboCountOf, handAt, type RangeFile, type RangeId } from './ranges';

/** 總表編號順序（需求指定，不是翻前行動順序）。1＝UTG … 4＝SB、5＝BTN。 */
export const CHART_POSITIONS = ['UTG', 'HJ', 'CO', 'SB', 'BTN'] as const;
export type ChartPosition = (typeof CHART_POSITIONS)[number];
export type EarliestPos = 1 | 2 | 3 | 4 | 5;

export const CHART_RANGE_ID: Record<ChartPosition, RangeId> = {
  UTG: 'RFI_UTG',
  HJ: 'RFI_HJ',
  CO: 'RFI_CO',
  SB: 'RFI_SB',
  BTN: 'RFI_BTN',
};

/** 開池加注代碼（規格 §0.2 的 R）。 */
export function isOpenRaise(code: string): boolean {
  return code === 'R';
}

export function positionNumber(pos: ChartPosition): EarliestPos {
  return (CHART_POSITIONS.indexOf(pos) + 1) as EarliestPos;
}

export function positionAt(n: EarliestPos): ChartPosition {
  const pos = CHART_POSITIONS[n - 1];
  if (!pos) throw new Error(`Invalid chart position number ${n}`);
  return pos;
}

export function opensHand(file: RangeFile, pos: ChartPosition, hand: string): boolean {
  const chart = file.ranges[CHART_RANGE_ID[pos]];
  if (!chart) return false;
  return isOpenRaise(actionFor(chart, hand));
}

/** 依 [UTG, HJ, CO, SB, BTN] 找出最早開此手的位置；五個位置都不開則為 null。 */
export function earliestOpenPosition(file: RangeFile, hand: string): EarliestPos | null {
  for (let i = 0; i < CHART_POSITIONS.length; i++) {
    if (opensHand(file, CHART_POSITIONS[i]!, hand)) return (i + 1) as EarliestPos;
  }
  return null;
}

export function earliestOpenGrid(file: RangeFile, ranks = RANK_ORDER): (EarliestPos | null)[][] {
  const grid: (EarliestPos | null)[][] = [];
  for (let row = 0; row < 13; row++) {
    const cells: (EarliestPos | null)[] = [];
    for (let col = 0; col < 13; col++) {
      cells.push(earliestOpenPosition(file, handAt(row, col, ranks)));
    }
    grid.push(cells);
  }
  return grid;
}

export interface ChartPositionStats {
  pos: ChartPosition;
  n: EarliestPos;
  rangeId: RangeId;
  /** 該位置 RFI 開池組合數（ranges.json `combos.R`）。 */
  officialCombos: number;
  /** 該位置 RFI 開池百分比（ranges.json `pct.R`）。 */
  officialPct: number;
  /** 最早開牌位置恰好是此位的格數與手牌。 */
  exclusiveCells: number;
  exclusiveCombos: number;
  exclusiveHands: string[];
}

function openHands(file: RangeFile, pos: ChartPosition): Set<string> {
  return new Set(file.ranges[CHART_RANGE_ID[pos]]?.actions.R ?? []);
}

export function chartPositionStats(file: RangeFile): ChartPositionStats[] {
  const earlier = new Set<string>();
  const out: ChartPositionStats[] = [];
  for (const pos of CHART_POSITIONS) {
    const chart = file.ranges[CHART_RANGE_ID[pos]];
    if (!chart) throw new Error(`missing range ${CHART_RANGE_ID[pos]}`);
    const exclusiveHands: string[] = [];
    for (const hand of openHands(file, pos)) {
      if (!earlier.has(hand)) exclusiveHands.push(hand);
    }
    exclusiveHands.sort();
    const officialCombos = chart.combos.R ?? 0;
    const officialPct = chart.pct.R ?? chart.total_pct ?? 0;
    out.push({
      pos,
      n: positionNumber(pos),
      rangeId: CHART_RANGE_ID[pos],
      officialCombos,
      officialPct,
      exclusiveCells: exclusiveHands.length,
      exclusiveCombos: exclusiveHands.reduce((n, h) => n + comboCountOf(h), 0),
      exclusiveHands,
    });
    for (const hand of openHands(file, pos)) earlier.add(hand);
  }
  return out;
}

export interface NestingGap {
  earlier: ChartPosition;
  later: ChartPosition;
  /** 較早位置有開、較晚位置沒開（此編號順序下的非包含關係）。 */
  inEarlierNotLater: string[];
}

/** 檢查總表編號順序下，較早範圍是否都包含於較晚範圍。 */
export function nestingGaps(file: RangeFile, ranks = RANK_ORDER): NestingGap[] {
  const out: NestingGap[] = [];
  for (let i = 0; i < CHART_POSITIONS.length; i++) {
    for (let j = i + 1; j < CHART_POSITIONS.length; j++) {
      const earlier = CHART_POSITIONS[i]!;
      const later = CHART_POSITIONS[j]!;
      const missing: string[] = [];
      for (let row = 0; row < 13; row++) {
        for (let col = 0; col < 13; col++) {
          const hand = handAt(row, col, ranks);
          if (opensHand(file, earlier, hand) && !opensHand(file, later, hand)) missing.push(hand);
        }
      }
      if (missing.length) out.push({ earlier, later, inEarlierNotLater: missing });
    }
  }
  return out;
}
