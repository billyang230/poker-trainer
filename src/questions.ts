/** 題庫欄位輔助。正式名稱是 `answer.range_ref`（課程規格 §6.1）；`answer_ref` 是舊寫法別名。 */

import { gradeMatrix, DEFAULT_MATRIX_RULE, type MatrixGrade } from './grading';
import type { Matrix } from './matrix';
import { actionFor, type RangeFile } from './ranges';

export interface AnswerRefFields {
  range_ref?: string;
  /** @deprecated 舊寫法，等同 range_ref */
  answer_ref?: string;
}

export class QuestionLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuestionLoadError';
  }
}

/**
 * 讀取範圍表參照。優先 `range_ref`；若只有 `answer_ref` 則當別名。
 * 兩者都有且不一致時視為題庫錯誤。
 */
export function resolveRangeRef(answer: AnswerRefFields): string | undefined {
  const official = typeof answer.range_ref === 'string' && answer.range_ref.length > 0 ? answer.range_ref : undefined;
  const legacy = typeof answer.answer_ref === 'string' && answer.answer_ref.length > 0 ? answer.answer_ref : undefined;
  if (official && legacy && official !== legacy) {
    throw new QuestionLoadError(`answer.range_ref (${official}) disagrees with legacy answer_ref (${legacy})`);
  }
  return official ?? legacy;
}

// ── 題目模型（課程規格 §6.1）與評分（§6.5）────────────────────────────


export type QuestionType = 'single_choice' | 'multi_select' | 'numeric' | 'matrix_click' | 'ordering' | 'checklist';

export interface QuestionOption {
  key: string;
  label_zh: string;
}

export interface Question {
  id: string;
  level: number;
  type: QuestionType;
  time_limit_s: number;
  difficulty: number;
  tags?: string[];
  stem: Record<string, string | number>;
  prompt_zh: string;
  options?: QuestionOption[];
  codes_allowed?: string[];
  answer: AnswerRefFields & {
    kind: 'exact' | 'set' | 'numeric' | 'matrix' | 'order';
    value?: string | number | string[];
  };
  grading?: { max_wrong_cells: number; wrong_must_be_borderline: boolean };
  explain: { template_id: string; vars: Record<string, string | number> };
}

/** 面對 limper（L1-E）：查 RFI 表，R → ISO、F → FOLD。 */
const LIMPER_KEYS: Record<string, string> = { R: 'ISO', F: 'FOLD' };

/**
 * §6.5 resolve_answer：有 range_ref 時一律查表（stem.hand），`answer.value` 只作審核。
 * 沒有 range_ref 時回傳 answer.value。
 */
export function resolveAnswer(q: Question, ranges: RangeFile): string | number | string[] | undefined {
  const ref = resolveRangeRef(q.answer);
  if (ref && q.answer.kind === 'exact') {
    const chart = ranges.ranges[ref];
    if (!chart) throw new QuestionLoadError(`${q.id}: unknown range_ref ${ref}`);
    const hand = q.stem.hand;
    if (typeof hand !== 'string') throw new QuestionLoadError(`${q.id}: range_ref needs stem.hand`);
    const code = actionFor(chart, hand);
    return q.stem.situation === 'one_limper' ? LIMPER_KEYS[code] ?? code : code;
  }
  return q.answer.value;
}

export interface GradeResult {
  correct: boolean;
  timeout: boolean;
  matrix?: MatrixGrade;
}

export function gradeQuestion(
  q: Question,
  response: unknown,
  ranges: RangeFile,
  timeout = false,
): GradeResult {
  let correct = false;
  let matrix: MatrixGrade | undefined;
  switch (q.answer.kind) {
    case 'exact':
      correct = response === resolveAnswer(q, ranges);
      break;
    case 'set': {
      const want = new Set(Array.isArray(q.answer.value) ? q.answer.value : []);
      const got = new Set(Array.isArray(response) ? (response as string[]) : []);
      correct = want.size === got.size && [...want].every((k) => got.has(k));
      break;
    }
    case 'order': {
      const want = Array.isArray(q.answer.value) ? q.answer.value : [];
      correct = Array.isArray(response) && response.length === want.length && want.every((k, i) => response[i] === k);
      break;
    }
    case 'matrix': {
      const ref = resolveRangeRef(q.answer);
      const chart = ref ? ranges.ranges[ref] : undefined;
      if (!chart) throw new QuestionLoadError(`${q.id}: matrix question needs a valid range_ref`);
      matrix = gradeMatrix(chart, response as Matrix, q.grading ?? DEFAULT_MATRIX_RULE, timeout);
      correct = matrix.passed;
      break;
    }
    case 'numeric':
      throw new QuestionLoadError(`${q.id}: numeric grading is not part of L1`);
  }
  if (timeout) correct = false;
  return { correct, timeout, matrix };
}

/** 第 7 章第 4 項：有 range_ref 的題目，answer.value 必須等於查表結果。 */
export function checkQuestionConsistency(questions: readonly Question[], ranges: RangeFile): void {
  const ids = new Set<string>();
  for (const q of questions) {
    if (ids.has(q.id)) throw new QuestionLoadError(`duplicate question id ${q.id}`);
    ids.add(q.id);
    const ref = resolveRangeRef(q.answer);
    if (ref && !ranges.ranges[ref]) throw new QuestionLoadError(`${q.id}: unknown range_ref ${ref}`);
    if (ref && q.answer.kind === 'exact' && q.answer.value !== undefined) {
      const resolved = resolveAnswer(q, ranges);
      if (resolved !== q.answer.value) {
        throw new QuestionLoadError(`${q.id}: answer.value ${String(q.answer.value)} != table ${String(resolved)}`);
      }
    }
  }
}
