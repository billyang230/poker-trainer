/** 講解模板（課程規格第 4 章）。第 7 章第 6 項：變數缺值就是錯誤，不能顯示 `{var}`。 */

export const TEMPLATES = {
  'L1.rfi.wrong': '{hand} 在 {pos} 應該 **{correct_action_zh}**。{pos} 的開池範圍約 {pct}%（{combos} 組合）。{reason}',
  'L1.matrix.wrong': '你有 {n_wrong} 格錯誤，其中 {n_missed_border} 格是邊緣格。漏標：{missed_list}；多標：{extra_list}。',
  'L1.order.wrong': '翻前順序是 UTG→HJ→CO→BTN→SB→BB；翻後順序 SB 最先、BTN 最後。BTN 有位置優勢，所以範圍最寬。',
} as const;

export type TemplateId = keyof typeof TEMPLATES;
export type TemplateVars = Record<string, string | number>;

export class TemplateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TemplateError';
  }
}

export function isTemplateId(id: string): id is TemplateId {
  return Object.prototype.hasOwnProperty.call(TEMPLATES, id);
}

export function templateVarNames(id: TemplateId): string[] {
  return [...new Set([...TEMPLATES[id].matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]!))];
}

export function fillTemplate(id: string, vars: TemplateVars): string {
  if (!isTemplateId(id)) throw new TemplateError(`unknown template ${id}`);
  const out = TEMPLATES[id].replace(/\{([a-z_]+)\}/g, (_m, name: string) => {
    const v = vars[name];
    if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (typeof v === 'number' && !Number.isFinite(v))) {
      throw new TemplateError(`${id}: missing value for {${name}}`);
    }
    return String(v);
  });
  if (/\{[a-z_]+\}/.test(out)) throw new TemplateError(`${id}: unresolved variable in output`);
  return out;
}
