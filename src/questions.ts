/** 題庫欄位輔助。正式名稱是 `answer.range_ref`（課程規格 §6.1）；`answer_ref` 是舊寫法別名。 */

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
