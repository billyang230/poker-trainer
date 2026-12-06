/** 課程規格 §0.2、§6.2 的範圍資料載入與驗證。 */

export const RANK_ORDER = 'AKQJT98765432';
export const ACTION_CODES = ['R', '3', '4', '5', 'C', 'F'] as const;
export type ActionCode = (typeof ACTION_CODES)[number];

export const RANGE_IDS = [
  'RFI_UTG',
  'RFI_HJ',
  'RFI_CO',
  'RFI_BTN',
  'RFI_SB',
  'BB_vs_BTN',
  'SB_vs_BTN_3bet',
  'BTN_vs_CO_open',
  'UTG_vs_3bet',
  'CO_vs_BTN_3bet',
  'BTN_vs_BB_3bet',
  'vs_4bet',
] as const;
export type RangeId = (typeof RANGE_IDS)[number];

/** 第 3.1 表：各動作組合數（不得用百分比反推手牌）。 */
export const EXPECTED_COMBOS: Record<RangeId, Record<string, number>> = {
  RFI_UTG: { R: 176 },
  RFI_HJ: { R: 218 },
  RFI_CO: { R: 354 },
  RFI_BTN: { R: 558 },
  RFI_SB: { R: 506 },
  BB_vs_BTN: { '3': 98, C: 484 },
  SB_vs_BTN_3bet: { '3': 124 },
  BTN_vs_CO_open: { '3': 46, C: 92 },
  UTG_vs_3bet: { '4': 34, C: 30 },
  CO_vs_BTN_3bet: { '4': 42, C: 74 },
  BTN_vs_BB_3bet: { '4': 42, C: 130 },
  vs_4bet: { '5': 34 },
};

export interface RangeChart {
  desc: string;
  actions: Partial<Record<ActionCode, string[]>>;
  combos: Partial<Record<ActionCode, number>>;
  pct: Partial<Record<ActionCode, number>>;
  total_pct?: number;
  matrix: ActionCode[][];
  borderline: string[];
}

export interface RangeFile {
  version: string;
  rank_order: string;
  matrix_layout?: string;
  ranges: Record<string, RangeChart>;
}

export class RangeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RangeValidationError';
  }
}

const CODE_SET = new Set<string>(ACTION_CODES);

export function comboCountOf(hand: string): number {
  if (hand.length === 2) return 6;
  if (hand.endsWith('s')) return 4;
  if (hand.endsWith('o')) return 12;
  throw new RangeValidationError(`Invalid hand: ${hand}`);
}

export function handAt(row: number, col: number, ranks = RANK_ORDER): string {
  const a = ranks[row];
  const b = ranks[col];
  if (a === undefined || b === undefined) {
    throw new RangeValidationError(`Index out of range: (${row}, ${col})`);
  }
  if (row === col) return `${a}${a}`;
  if (row < col) return `${a}${b}s`;
  return `${b}${a}o`;
}

export function isActionCode(value: string): value is ActionCode {
  return CODE_SET.has(value);
}

export function actionFor(chart: RangeChart, hand: string): ActionCode {
  for (const [code, hands] of Object.entries(chart.actions)) {
    if (hands?.includes(hand) && isActionCode(code)) return code;
  }
  return 'F';
}

/** §0.2：四鄰（不越界）中至少一格代碼不同，即為邊緣格。 */
export function computeBorderline(matrix: ActionCode[][], ranks = RANK_ORDER): string[] {
  const out: string[] = [];
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 13; j++) {
      const code = matrix[i]?.[j];
      if (code === undefined) continue;
      const neighbors: Array<[number, number]> = [
        [i - 1, j],
        [i + 1, j],
        [i, j - 1],
        [i, j + 1],
      ];
      const border = neighbors.some(([ni, nj]) => {
        const other = matrix[ni]?.[nj];
        return other !== undefined && other !== code;
      });
      if (border) out.push(handAt(i, j, ranks));
    }
  }
  return out;
}

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new RangeValidationError(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
}

function asStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((x) => typeof x !== 'string')) {
    throw new RangeValidationError(`${path} must be a string array`);
  }
  return value;
}

function parseChart(value: unknown, path: string): RangeChart {
  const obj = asRecord(value, path);
  if (typeof obj.desc !== 'string' || obj.desc.length === 0) {
    throw new RangeValidationError(`${path}.desc must be a non-empty string`);
  }
  const actionsRaw = asRecord(obj.actions, `${path}.actions`);
  const actions: RangeChart['actions'] = {};
  for (const [code, hands] of Object.entries(actionsRaw)) {
    if (!isActionCode(code) || code === 'F') {
      throw new RangeValidationError(`${path}.actions has invalid code ${code}`);
    }
    actions[code] = asStringArray(hands, `${path}.actions.${code}`);
  }
  const combosRaw = asRecord(obj.combos, `${path}.combos`);
  const combos: RangeChart['combos'] = {};
  for (const [code, n] of Object.entries(combosRaw)) {
    if (!isActionCode(code) || typeof n !== 'number' || !Number.isFinite(n)) {
      throw new RangeValidationError(`${path}.combos.${code} is invalid`);
    }
    combos[code] = n;
  }
  const pctRaw = asRecord(obj.pct, `${path}.pct`);
  const pct: RangeChart['pct'] = {};
  for (const [code, n] of Object.entries(pctRaw)) {
    if (!isActionCode(code) || typeof n !== 'number' || !Number.isFinite(n)) {
      throw new RangeValidationError(`${path}.pct.${code} is invalid`);
    }
    pct[code] = n;
  }
  if (!Array.isArray(obj.matrix) || obj.matrix.length !== 13) {
    throw new RangeValidationError(`${path}.matrix must be 13 rows`);
  }
  const matrix: ActionCode[][] = obj.matrix.map((row, i) => {
    if (!Array.isArray(row) || row.length !== 13) {
      throw new RangeValidationError(`${path}.matrix[${i}] must have 13 cells`);
    }
    return row.map((cell, j) => {
      if (typeof cell !== 'string' || !isActionCode(cell)) {
        throw new RangeValidationError(`${path}.matrix[${i}][${j}] invalid code ${String(cell)}`);
      }
      return cell;
    });
  });
  if (matrix.reduce((n, row) => n + row.length, 0) !== 169) {
    throw new RangeValidationError(`${path}.matrix must have 169 cells`);
  }
  return {
    desc: obj.desc,
    actions,
    combos,
    pct,
    total_pct: typeof obj.total_pct === 'number' ? obj.total_pct : undefined,
    matrix,
    borderline: asStringArray(obj.borderline, `${path}.borderline`),
  };
}

export function parseRangeFile(data: unknown): RangeFile {
  const obj = asRecord(data, 'ranges.json');
  if (typeof obj.version !== 'string' || obj.version.length === 0) {
    throw new RangeValidationError('version must be a non-empty string');
  }
  if (obj.rank_order !== RANK_ORDER) {
    throw new RangeValidationError(`rank_order must be ${RANK_ORDER}`);
  }
  const rangesRaw = asRecord(obj.ranges, 'ranges');
  const ranges: Record<string, RangeChart> = {};
  for (const id of RANGE_IDS) {
    if (!(id in rangesRaw)) throw new RangeValidationError(`missing range ${id}`);
    ranges[id] = parseChart(rangesRaw[id], id);
  }
  return {
    version: obj.version,
    rank_order: obj.rank_order,
    matrix_layout: typeof obj.matrix_layout === 'string' ? obj.matrix_layout : undefined,
    ranges,
  };
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) throw new RangeValidationError(message);
}

export function validateRangeFile(file: RangeFile): void {
  const ranks = file.rank_order;
  for (const id of RANGE_IDS) {
    const chart = file.ranges[id];
    if (!chart) throw new RangeValidationError(`missing range ${id}`);
    const fromMatrix: Partial<Record<ActionCode, string[]>> = {};
    let comboSum = 0;
    const seen = new Set<string>();

    for (let i = 0; i < 13; i++) {
      for (let j = 0; j < 13; j++) {
        const hand = handAt(i, j, ranks);
        const code = chart.matrix[i]?.[j];
        if (code === undefined) throw new RangeValidationError(`${id}: missing cell (${i},${j})`);
        comboSum += comboCountOf(hand);
        const listed = actionFor(chart, hand);
        if (listed !== code) {
          throw new RangeValidationError(`${id}: ${hand} matrix=${code} list=${listed}`);
        }
        if (code !== 'F') {
          if (seen.has(hand)) throw new RangeValidationError(`${id}: ${hand} in two actions`);
          seen.add(hand);
          (fromMatrix[code] ??= []).push(hand);
        }
      }
    }
    assertEqual(comboSum, 1326, `${id}: matrix combos ${comboSum} != 1326`);

    for (const code of ACTION_CODES) {
      if (code === 'F') continue;
      const expected = EXPECTED_COMBOS[id][code];
      const listed = [...(chart.actions[code] ?? [])].sort();
      const matrixHands = [...(fromMatrix[code] ?? [])].sort();
      if (expected === undefined && listed.length === 0 && matrixHands.length === 0) continue;
      if (listed.join() !== matrixHands.join()) {
        throw new RangeValidationError(`${id}: actions.${code} is not a two-way match with the matrix`);
      }
      const combos = listed.reduce((n, h) => n + comboCountOf(h), 0);
      if (expected !== undefined) {
        assertEqual(combos, expected, `${id}: ${code} combos ${combos} != ${expected} (spec §3.1)`);
      }
      assertEqual(chart.combos[code], combos, `${id}: combos.${code} ${chart.combos[code]} != ${combos}`);
      const pct = Math.round((combos / 1326) * 1000) / 10;
      if (chart.pct[code] !== pct) {
        throw new RangeValidationError(`${id}: pct.${code} ${chart.pct[code]} != ${pct}`);
      }
    }

    const extraActions = Object.keys(chart.actions).filter((c) => c !== 'F' && EXPECTED_COMBOS[id][c] === undefined);
    if (extraActions.length > 0) {
      throw new RangeValidationError(`${id}: unexpected actions ${extraActions.join(',')}`);
    }

    const computed = computeBorderline(chart.matrix, ranks);
    const given = [...chart.borderline].sort();
    const expected = [...computed].sort();
    if (given.join() !== expected.join()) {
      throw new RangeValidationError(`${id}: borderline does not match §0.2 neighbor rule`);
    }
  }

  const rfi = (id: RangeId) => new Set(file.ranges[id]?.actions.R ?? []);
  const subset = (a: RangeId, b: RangeId) => {
    const missing = [...rfi(a)].filter((h) => !rfi(b).has(h));
    if (missing.length) throw new RangeValidationError(`${a} is not a subset of ${b}: ${missing.join(', ')}`);
  };
  subset('RFI_UTG', 'RFI_HJ');
  subset('RFI_HJ', 'RFI_CO');
  subset('RFI_CO', 'RFI_BTN');
  subset('RFI_SB', 'RFI_BTN');
}

export function loadRangeFile(data: unknown): RangeFile {
  const file = parseRangeFile(data);
  validateRangeFile(file);
  return file;
}
