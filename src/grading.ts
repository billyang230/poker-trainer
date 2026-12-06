/** 評分（課程規格 §2.1–2.2、§6.5）。 */

import { matrixCells, type Matrix } from './matrix';
import { comboCountOf, type ActionCode, type RangeChart } from './ranges';

export interface WrongCell {
  hand: string;
  expected: ActionCode;
  got: ActionCode;
  borderline: boolean;
}

export interface MatrixGrade {
  passed: boolean;
  cell_accuracy: number;
  wrong_cells: WrongCell[];
  /** 錯在非邊緣格的數目（嚴重錯誤）。 */
  missed_non_border: number;
  /** 錯格 combos 總和 ÷ 1326。 */
  combo_weighted_error: number;
}

export interface MatrixGradingRule {
  max_wrong_cells: number;
  wrong_must_be_borderline: boolean;
}

export const DEFAULT_MATRIX_RULE: MatrixGradingRule = { max_wrong_cells: 3, wrong_must_be_borderline: true };

/** §2.2：錯誤格 ≤ 3 且全為邊緣格才通過。逾時一律不通過。 */
export function gradeMatrix(
  chart: RangeChart,
  response: Matrix,
  rule: MatrixGradingRule = DEFAULT_MATRIX_RULE,
  timeout = false,
): MatrixGrade {
  const border = new Set(chart.borderline);
  const wrong: WrongCell[] = [];
  for (const { row, col, hand } of matrixCells()) {
    const expected = chart.matrix[row]![col]!;
    const got = response[row]?.[col] ?? 'F';
    if (got !== expected) wrong.push({ hand, expected, got, borderline: border.has(hand) });
  }
  const nonBorder = wrong.filter((w) => !w.borderline).length;
  const combos = wrong.reduce((n, w) => n + comboCountOf(w.hand), 0);
  const passed =
    !timeout &&
    wrong.length <= rule.max_wrong_cells &&
    (!rule.wrong_must_be_borderline || nonBorder === 0);
  return {
    passed,
    cell_accuracy: (169 - wrong.length) / 169,
    wrong_cells: wrong,
    missed_non_border: nonBorder,
    combo_weighted_error: combos / 1326,
  };
}
