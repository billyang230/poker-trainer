/** 13×13 矩陣的純邏輯（不碰 DOM），供 UI 元件與評分共用。佈局見課程規格 §0.2。 */

import { ACTION_CODES, RANK_ORDER, handAt, type ActionCode, type RangeChart } from './ranges';

export type Matrix = ActionCode[][];

/** RFI 關卡只循環 R／F（§2.1：預設循環 F→R→…）。 */
export const RFI_CYCLE: readonly ActionCode[] = ['F', 'R'];

/** 六碼全開時的循環順序。 */
export const FULL_CYCLE: readonly ActionCode[] = ['F', 'R', 'C', '3', '4', '5'];

/** 每個代碼的中文名稱（顯示文字，色盲友善：顏色之外一定附文字）。 */
export const CODE_LABEL_ZH: Record<ActionCode, string> = {
  R: '加注',
  '3': '3bet',
  '4': '4bet',
  '5': '5bet 全下',
  C: '跟注',
  F: '棄牌',
};

export interface MatrixCell {
  row: number;
  col: number;
  hand: string;
}

/** 依 §0.2 列出 169 格（列優先）。 */
export function matrixCells(ranks = RANK_ORDER): MatrixCell[] {
  const out: MatrixCell[] = [];
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 13; col++) out.push({ row, col, hand: handAt(row, col, ranks) });
  }
  return out;
}

export function filledMatrix(code: ActionCode = 'F'): Matrix {
  return Array.from({ length: 13 }, () => Array.from({ length: 13 }, () => code));
}

export function cloneMatrix(m: Matrix): Matrix {
  return m.map((row) => [...row]);
}

export function matrixOf(chart: RangeChart): Matrix {
  return cloneMatrix(chart.matrix);
}

/** 把 codes_allowed 正規化成循環：只留合法代碼、去重、F 放第一個。 */
export function cycleFor(codes: readonly string[]): ActionCode[] {
  const set = new Set(codes);
  const out: ActionCode[] = ['F'];
  for (const code of ACTION_CODES) {
    if (code !== 'F' && set.has(code)) out.push(code);
  }
  return out;
}

/** 點一下時的下一個代碼。不在循環內的代碼回到循環第一個。 */
export function nextCode(current: ActionCode, cycle: readonly ActionCode[]): ActionCode {
  if (cycle.length === 0) return current;
  const idx = cycle.indexOf(current);
  if (idx === -1) return cycle[0]!;
  return cycle[(idx + 1) % cycle.length]!;
}

/** 設定一格，回傳是否有改變。 */
export function paintCell(m: Matrix, row: number, col: number, code: ActionCode): boolean {
  const r = m[row];
  if (!r || r[col] === undefined || r[col] === code) return false;
  r[col] = code;
  return true;
}

export function matrixCodeAt(m: Matrix, hand: string, ranks = RANK_ORDER): ActionCode | undefined {
  const pos = handPosition(hand, ranks);
  return pos ? m[pos.row]?.[pos.col] : undefined;
}

/** 手牌代碼 → 矩陣位置（AKs → (0,1)、AKo → (1,0)、AA → (0,0)）。 */
export function handPosition(hand: string, ranks = RANK_ORDER): { row: number; col: number } | undefined {
  const a = ranks.indexOf(hand[0] ?? '');
  const b = ranks.indexOf(hand[1] ?? '');
  if (a === -1 || b === -1) return undefined;
  if (hand.length === 2) return a === b ? { row: a, col: a } : undefined;
  if (a >= b) return undefined;
  if (hand[2] === 's' && hand.length === 3) return { row: a, col: b };
  if (hand[2] === 'o' && hand.length === 3) return { row: b, col: a };
  return undefined;
}
