/**
 * L1 起手牌與位置（課程規格第 4 章 L1、§2.4–2.5、§5.1 L1）。
 * 答案一律查 ranges.json，不用百分比反推。
 */

import type { GradeResult, Question } from './questions';
import { pick, shuffle, type Rng } from './rng';
import { matrixCells } from './matrix';
import { actionFor, type RangeFile } from './ranges';
import { fillTemplate } from './templates';

export const PREFLOP_ORDER = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'] as const;
export const POSTFLOP_ORDER = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'] as const;
export const RFI_POSITIONS = ['UTG', 'HJ', 'CO', 'BTN', 'SB'] as const;
export type Position = (typeof PREFLOP_ORDER)[number];
export type RfiPos = (typeof RFI_POSITIONS)[number];

/**
 * L1-E 出題位置。前面要有人能 limp，且要有自己的 RFI 表：HJ／CO／BTN。
 * SB／BB 面對 limper 的範圍規格寫法有歧義（見 PR 說明），v1.0 先不出題。
 */
export const L1E_POSITIONS = ['HJ', 'CO', 'BTN'] as const satisfies readonly RfiPos[];

export type L1Kind = 'L1-A' | 'L1-B' | 'L1-C' | 'L1-D' | 'L1-E';

export const TIME_LIMIT_S: Record<L1Kind, number> = {
  'L1-A': 8,
  'L1-B': 180,
  'L1-C': 20,
  'L1-D': 10,
  'L1-E': 10,
};

/** 「再放寬一級」的鏈：UTG → HJ → CO → BTN。SB 不在鏈上（SB ⊂ BTN）。 */
const PREV: Partial<Record<RfiPos, RfiPos>> = { HJ: 'UTG', CO: 'HJ', BTN: 'CO' };
const NEXT: Partial<Record<RfiPos, RfiPos>> = { UTG: 'HJ', HJ: 'CO', CO: 'BTN' };
const PLAYERS_BEHIND: Record<RfiPos, number> = { UTG: 5, HJ: 4, CO: 3, BTN: 2, SB: 1 };

export function rfiRef(pos: RfiPos): `RFI_${RfiPos}` {
  return `RFI_${pos}`;
}

export function openLabel(pos: RfiPos): string {
  return pos === 'SB' ? '加注 3bb' : '加注 2.5bb';
}

export function kindOf(q: Question): L1Kind {
  const m = /^(L1-[A-E])/.exec(q.id);
  if (!m) throw new Error(`not an L1 question: ${q.id}`);
  return m[1] as L1Kind;
}

// ── 出題 ─────────────────────────────────────────────────────

export function makeL1A(pos: RfiPos, hand: string): Question {
  return {
    id: `L1-A-${pos}-${hand}`,
    level: 1,
    type: 'single_choice',
    time_limit_s: TIME_LIMIT_S['L1-A'],
    difficulty: 1,
    tags: [`range_ref:${rfiRef(pos)}`, `hand:${hand}`],
    stem: { pos, hand, situation: 'folded_to_hero' },
    prompt_zh: `你在 ${pos}，前面全棄牌，手牌 ${hand}。怎麼做？`,
    options: [
      { key: 'R', label_zh: openLabel(pos) },
      { key: 'F', label_zh: '棄牌' },
    ],
    answer: { kind: 'exact', range_ref: rfiRef(pos) },
    explain: { template_id: 'L1.rfi.wrong', vars: {} },
  };
}

export function makeL1E(pos: RfiPos, hand: string): Question {
  return {
    id: `L1-E-${pos}-${hand}`,
    level: 1,
    type: 'single_choice',
    time_limit_s: TIME_LIMIT_S['L1-E'],
    difficulty: 2,
    tags: [`range_ref:${rfiRef(pos)}`, `hand:${hand}`],
    stem: { pos, hand, situation: 'one_limper' },
    prompt_zh: `你在 ${pos}，手牌 ${hand}，前面一位玩家 limp。怎麼做？`,
    options: [
      { key: 'ISO', label_zh: 'ISO（4bb）' },
      { key: 'CALL', label_zh: '跟著 limp（1bb）' },
      { key: 'FOLD', label_zh: '棄牌' },
    ],
    answer: { kind: 'exact', range_ref: rfiRef(pos) },
    explain: { template_id: 'L1.rfi.wrong', vars: {} },
  };
}

export function makeL1B(pos: RfiPos): Question {
  return {
    id: `L1-B-${pos}`,
    level: 1,
    type: 'matrix_click',
    time_limit_s: TIME_LIMIT_S['L1-B'],
    difficulty: 3,
    tags: [`range_ref:${rfiRef(pos)}`],
    stem: { pos },
    prompt_zh: `請在矩陣上標出 ${pos} 的 RFI 範圍（R=加注，F=棄牌）。`,
    codes_allowed: ['R', 'F'],
    answer: { kind: 'matrix', range_ref: rfiRef(pos) },
    grading: { max_wrong_cells: 3, wrong_must_be_borderline: true },
    explain: { template_id: 'L1.matrix.wrong', vars: {} },
  };
}

export function makeL1C(street: 'preflop' | 'postflop', rng: Rng): Question {
  const order = street === 'preflop' ? PREFLOP_ORDER : POSTFLOP_ORDER;
  let options = shuffle(rng, order);
  // 避免洗出來剛好就是答案
  if (options.every((p, i) => p === order[i])) options = [...options.slice(1), options[0]!];
  return {
    id: `L1-C-${street}`,
    level: 1,
    type: 'ordering',
    time_limit_s: TIME_LIMIT_S['L1-C'],
    difficulty: 1,
    tags: [`order:${street}`],
    stem: { street },
    prompt_zh: `依「${street === 'preflop' ? '翻前' : '翻後'}行動順序」排列 6 個位置（先行動的先點）。`,
    options: options.map((p) => ({ key: p, label_zh: p })),
    answer: { kind: 'order', value: [...order] },
    explain: { template_id: 'L1.order.wrong', vars: {} },
  };
}

const POS_OPTIONS = PREFLOP_ORDER.map((p) => ({ key: p, label_zh: p }));

/** L1-D 位置概念題庫（答案依第 4 章 L1 答案鍵與 §0.1 的行動順序）。 */
export const L1D_BANK: readonly Question[] = (
  [
    ['翻後誰最後行動？', 'BTN', POS_OPTIONS],
    ['翻後誰最先行動？', 'SB', POS_OPTIONS],
    ['翻前誰最先行動？', 'UTG', POS_OPTIONS],
    ['翻前誰最後行動？', 'BB', POS_OPTIONS],
    ['BTN 的下一位是？', 'SB', POS_OPTIONS],
    ['UTG 的下一位是？', 'HJ', POS_OPTIONS],
    ['CO 的下一位是？', 'BTN', POS_OPTIONS],
    ['SB 的下一位是？', 'BB', POS_OPTIONS],
    [
      'BB 在翻後是第幾個行動？',
      'second',
      [
        { key: 'first', label_zh: '第一個' },
        { key: 'second', label_zh: '第二個' },
        { key: 'last', label_zh: '最後一個' },
      ],
    ],
    ['哪個位置的 RFI 範圍最寬？', 'BTN', POS_OPTIONS.filter((o) => o.key !== 'BB')],
  ] as const
).map(([prompt, answer, options], i): Question => ({
  id: `L1-D-${String(i + 1).padStart(4, '0')}`,
  level: 1,
  type: 'single_choice',
  time_limit_s: TIME_LIMIT_S['L1-D'],
  difficulty: 1,
  tags: ['concept:position'],
  stem: {},
  prompt_zh: prompt,
  options: options.map((o) => ({ ...o })),
  answer: { kind: 'exact', value: answer },
  explain: { template_id: 'L1.order.wrong', vars: {} },
}));

/**
 * §2.5 範圍類抽樣：50% 邊緣格、30% 範圍內非邊緣、20% 範圍外非邊緣；
 * 同一手牌 10 題內不重複（跨位置共用紀錄）。
 */
export class HandSampler {
  private readonly recent: string[] = [];

  constructor(
    private readonly rng: Rng,
    private readonly ranges: RangeFile,
    private readonly window = 10,
  ) {}

  buckets(pos: RfiPos): { border: string[]; inside: string[]; outside: string[] } {
    const chart = this.ranges.ranges[rfiRef(pos)]!;
    const border = new Set(chart.borderline);
    const out = { border: [] as string[], inside: [] as string[], outside: [] as string[] };
    for (const { hand } of matrixCells()) {
      if (border.has(hand)) out.border.push(hand);
      else if (actionFor(chart, hand) === 'R') out.inside.push(hand);
      else out.outside.push(hand);
    }
    return out;
  }

  next(pos: RfiPos): string {
    const b = this.buckets(pos);
    const fresh = (list: string[]) => list.filter((h) => !this.recent.includes(h));
    const weighted: Array<[number, string[]]> = [
      [0.5, fresh(b.border)],
      [0.3, fresh(b.inside)],
      [0.2, fresh(b.outside)],
    ];
    const live = weighted.filter(([, list]) => list.length > 0);
    const total = live.reduce((n, [w]) => n + w, 0);
    let roll = this.rng() * total;
    let chosen = live[live.length - 1]![1];
    for (const [w, list] of live) {
      if (roll < w) {
        chosen = list;
        break;
      }
      roll -= w;
    }
    const hand = pick(this.rng, chosen);
    this.recent.push(hand);
    if (this.recent.length > this.window - 1) this.recent.shift();
    return hand;
  }
}

// ── 講解 ─────────────────────────────────────────────────────

function rfiSet(ranges: RangeFile, pos: RfiPos): Set<string> {
  return new Set(ranges.ranges[rfiRef(pos)]!.actions.R ?? []);
}

/** 依矩陣順序列出 pos 比 prev 多的手牌。 */
export function addedLayer(ranges: RangeFile, pos: RfiPos, prev: RfiPos): string[] {
  const now = rfiSet(ranges, pos);
  const before = rfiSet(ranges, prev);
  return matrixCells()
    .map((c) => c.hand)
    .filter((h) => now.has(h) && !before.has(h));
}

function listPreview(hands: string[], max = 12): string {
  if (hands.length <= max) return hands.join('、');
  return `${hands.slice(0, max).join('、')} 等 ${hands.length} 手`;
}

/** 第 4 章 L1 `reason` 規則（依序判斷）；三條都不符時給不含變數的補充說明。 */
export function l1Reason(ranges: RangeFile, pos: RfiPos, hand: string): string {
  const inRange = rfiSet(ranges, pos).has(hand);
  const prev = PREV[pos];
  const next = NEXT[pos];
  if (inRange && prev && !rfiSet(ranges, prev).has(hand)) {
    const desc = `${pos} 比 ${prev} 多開 ${listPreview(addedLayer(ranges, pos, prev))}`;
    return `這手牌是從 ${prev} 再放寬一級才加入的：${desc}。`;
  }
  if (!inRange && next && rfiSet(ranges, next).has(hand)) {
    return `這手牌要等到 ${next} 才能開，在 ${pos} 後面還有 ${PLAYERS_BEHIND[pos]} 位玩家，被 3bet 或被壓制的風險高。`;
  }
  const border = new Set(ranges.ranges[rfiRef(pos)]!.borderline);
  if (!inRange && !border.has(hand)) {
    return `這手牌太弱／不連張／缺乏同花，在 ${pos} 開池的長期期望值為負（含抽水）。`;
  }
  if (inRange) {
    return pos === 'SB'
      ? '這手牌在 SB 的範圍內。SB 是 raise-or-fold，不 limp。'
      : `這手牌在 ${pos} 的範圍內，前面全棄牌就直接加注開池。`;
  }
  return `這手牌在 ${pos} 範圍的邊緣外側，差一點，但在這個位置仍應棄牌。`;
}

export const LIMP_NOTE = 'NL2 抽水高，limp 既沒有主動權也無法孤立對手，一律 加注或棄牌。';

const ACTION_ZH: Record<string, (pos: RfiPos) => string> = {
  R: openLabel,
  F: () => '棄牌',
  ISO: () => 'iso-raise（4bb）',
  FOLD: () => '棄牌',
};

export interface Explanation {
  /** 正確答案的中文說明。 */
  answer_zh: string;
  /** 已填好的講解（可含 **粗體**）。 */
  text: string;
}

/** 依第 4 章 L1 模板產生講解。模板缺值會丟 TemplateError（第 7 章第 6 項）。 */
export function explainL1(q: Question, response: unknown, result: GradeResult, ranges: RangeFile, correct: unknown): Explanation {
  const kind = kindOf(q);
  if (kind === 'L1-A' || kind === 'L1-E') {
    const pos = q.stem.pos as RfiPos;
    const hand = q.stem.hand as string;
    const chart = ranges.ranges[rfiRef(pos)]!;
    const answerZh = ACTION_ZH[String(correct)]!(pos);
    let text = fillTemplate('L1.rfi.wrong', {
      hand,
      pos,
      correct_action_zh: answerZh,
      pct: chart.pct.R ?? 0,
      combos: chart.combos.R ?? 0,
      reason: l1Reason(ranges, pos, hand),
    });
    if (response === 'CALL') text += ` ${LIMP_NOTE}`;
    return { answer_zh: answerZh, text };
  }
  if (kind === 'L1-B') {
    const m = result.matrix!;
    const missed = m.wrong_cells.filter((w) => w.expected === 'R').map((w) => w.hand);
    const extra = m.wrong_cells.filter((w) => w.expected !== 'R').map((w) => w.hand);
    let text = fillTemplate('L1.matrix.wrong', {
      n_wrong: m.wrong_cells.length,
      n_missed_border: m.wrong_cells.filter((w) => w.borderline).length,
      missed_list: missed.length ? missed.join('、') : '無',
      extra_list: extra.length ? extra.join('、') : '無',
    });
    if (m.missed_non_border > 0) {
      text += ` **其中 ${m.missed_non_border} 格不是邊緣格，屬於嚴重錯誤**（不在範圍交界，應該背熟）。`;
    }
    return { answer_zh: `${q.stem.pos} 的 RFI 範圍（見參考矩陣）`, text };
  }
  if (kind === 'L1-C') {
    return { answer_zh: (q.answer.value as string[]).join(' → '), text: fillTemplate('L1.order.wrong', {}) };
  }
  const opt = q.options?.find((o) => o.key === correct);
  return { answer_zh: opt?.label_zh ?? String(correct), text: fillTemplate('L1.order.wrong', {}) };
}

// ── 通關判定（§5.1 L1）──────────────────────────────────────

export interface L1Attempt {
  question_id: string;
  kind: L1Kind;
  pos?: string;
  correct: boolean;
  response_time_ms: number;
  timeout: boolean;
}

export interface L1PassReport {
  passed: boolean;
  /** ① L1-A／L1-E 近 50 題 */
  window_size: number;
  distinct_in_window: number;
  accuracy50: number;
  accuracy_ok: boolean;
  /** ② 各位置矩陣目前的連續通過次數 */
  matrix_streaks: Record<RfiPos, number>;
  matrix_ok: boolean;
  /** ③ L1-A 平均答題秒數（視窗內；逾時以時限計） */
  avg_time_s: number | null;
  time_ok: boolean;
  /** 每個位置 L1-A 單手題累計題數 */
  single_counts: Record<RfiPos, number>;
  counts_ok: boolean;
}

export const L1_PASS = {
  window: 50,
  min_distinct: 40,
  min_accuracy: 0.95,
  matrix_streak: 2,
  max_avg_time_s: 6,
  min_per_position: 10,
} as const;

export function checkL1Pass(attempts: readonly L1Attempt[]): L1PassReport {
  const single = attempts.filter((a) => a.kind === 'L1-A' || a.kind === 'L1-E');
  const window = single.slice(-L1_PASS.window);
  const distinct = new Set(window.map((a) => a.question_id)).size;
  const accuracy = window.length ? window.filter((a) => a.correct && !a.timeout).length / window.length : 0;
  const accuracyOk =
    window.length >= L1_PASS.window && distinct >= L1_PASS.min_distinct && accuracy >= L1_PASS.min_accuracy;

  const zero = (): Record<RfiPos, number> => ({ UTG: 0, HJ: 0, CO: 0, BTN: 0, SB: 0 });
  const streaks = zero();
  for (const pos of RFI_POSITIONS) {
    const mine = attempts.filter((a) => a.kind === 'L1-B' && a.pos === pos);
    let n = 0;
    for (let i = mine.length - 1; i >= 0 && mine[i]!.correct && !mine[i]!.timeout; i--) n++;
    streaks[pos] = n;
  }
  const matrixOk = RFI_POSITIONS.every((p) => streaks[p] >= L1_PASS.matrix_streak);

  const limitMs = TIME_LIMIT_S['L1-A'] * 1000;
  const timed = window.filter((a) => a.kind === 'L1-A');
  const avg = timed.length
    ? timed.reduce((n, a) => n + (a.timeout ? limitMs : Math.min(a.response_time_ms, limitMs)), 0) / timed.length / 1000
    : null;
  const timeOk = avg !== null && avg <= L1_PASS.max_avg_time_s;

  const counts = zero();
  for (const a of attempts) {
    if (a.kind === 'L1-A' && a.pos && a.pos in counts) counts[a.pos as RfiPos]++;
  }
  const countsOk = RFI_POSITIONS.every((p) => counts[p] >= L1_PASS.min_per_position);

  return {
    passed: accuracyOk && matrixOk && timeOk && countsOk,
    window_size: window.length,
    distinct_in_window: distinct,
    accuracy50: accuracy,
    accuracy_ok: accuracyOk,
    matrix_streaks: streaks,
    matrix_ok: matrixOk,
    avg_time_s: avg,
    time_ok: timeOk,
    single_counts: counts,
    counts_ok: countsOk,
  };
}

// ── 一輪練習的出題器 ─────────────────────────────────────────

export type L1Mode = 'A' | 'E' | 'C' | 'D' | 'mix';

/** 依模式出下一題。`pos` 指定時 L1-A 只出該位置。 */
export function nextL1Question(
  mode: L1Mode,
  ctx: { rng: Rng; sampler: HandSampler; pos?: RfiPos; index: number },
): Question {
  const { rng, sampler } = ctx;
  const kind: L1Kind =
    mode === 'mix'
      ? pick(rng, ['L1-A', 'L1-A', 'L1-A', 'L1-E', 'L1-C', 'L1-D'] as const)
      : (`L1-${mode}` as L1Kind);
  switch (kind) {
    case 'L1-A': {
      const pos = ctx.pos ?? RFI_POSITIONS[ctx.index % RFI_POSITIONS.length]!;
      return makeL1A(pos, sampler.next(pos));
    }
    case 'L1-E': {
      const pos =
        ctx.pos && (L1E_POSITIONS as readonly string[]).includes(ctx.pos) ? ctx.pos : pick(rng, L1E_POSITIONS);
      return makeL1E(pos, sampler.next(pos));
    }
    case 'L1-C':
      return makeL1C(rng() < 0.5 ? 'preflop' : 'postflop', rng);
    default:
      return pick(rng, L1D_BANK);
  }
}

/** 「重做同類題」：同題型、同位置，換一手。 */
export function similarQuestion(q: Question, ctx: { rng: Rng; sampler: HandSampler }): Question {
  const kind = kindOf(q);
  const pos = q.stem.pos as RfiPos | undefined;
  if (kind === 'L1-A' && pos) return makeL1A(pos, ctx.sampler.next(pos));
  if (kind === 'L1-E' && pos) return makeL1E(pos, ctx.sampler.next(pos));
  if (kind === 'L1-B' && pos) return makeL1B(pos);
  if (kind === 'L1-C') return makeL1C(q.stem.street === 'postflop' ? 'postflop' : 'preflop', ctx.rng);
  return pick(ctx.rng, L1D_BANK.filter((d) => d.id !== q.id));
}
