/**
 * L1 練習畫面：選單 → 一輪題目（每題計時、立即評分與講解）→ 結算。
 * 作答紀錄只放在記憶體（重新整理會清除）；本機持久化在 #3 做。
 */

import {
  HandSampler,
  L1E_POSITIONS,
  RFI_POSITIONS,
  checkL1Pass,
  explainL1,
  kindOf,
  makeL1B,
  nextL1Question,
  rfiRef,
  similarQuestion,
  type L1Attempt,
  type L1Mode,
  type RfiPos,
} from '../../../src/l1';
import { RFI_CYCLE, matrixOf } from '../../../src/matrix';
import { gradeQuestion, resolveAnswer, type GradeResult, type Question } from '../../../src/questions';
import { seededRng } from '../../../src/rng';
import { RANGES } from '../data';
import { button, h } from './dom';
import { createLegend, createMatrix, type CellMark, type MatrixHandle } from './matrix';

const ROUND_SIZE = 10;

/** 本次開啟頁面的作答紀錄（§6.3 精簡版）。 */
const attempts: L1Attempt[] = [];

const rng = seededRng((Date.now() ^ (performance.now() * 1000)) >>> 0);
const sampler = new HandSampler(rng, RANGES);

/** 把 **粗體** 轉成 <strong>，其餘一律當純文字。 */
function richText(text: string): HTMLElement {
  const p = h('p', { class: 'explain' });
  text.split('**').forEach((part, i) => p.append(i % 2 ? h('strong', {}, part) : document.createTextNode(part)));
  return p;
}

function pct(x: number): string {
  return `${(x * 100).toFixed(1)}%`;
}

interface Round {
  mode: L1Mode | 'B';
  pos?: RfiPos;
  index: number;
  total: number;
  correct: number;
  queue: Question[];
}

export function renderL1View(root: HTMLElement): void {
  let stopTimer: (() => void) | null = null;
  const clear = (): void => {
    stopTimer?.();
    stopTimer = null;
  };

  // ── 選單 ──
  const showMenu = (): void => {
    clear();
    const posSelect = h('select', { 'aria-label': '位置' }, h('option', { value: '' }, '全部位置輪流'));
    for (const p of RFI_POSITIONS) posSelect.append(h('option', { value: p }, p));
    const matrixSelect = h('select', { 'aria-label': '矩陣位置' });
    for (const p of RFI_POSITIONS) matrixSelect.append(h('option', { value: p }, p));
    const start = (mode: L1Mode | 'B', pos?: RfiPos) => () =>
      startRound({ mode, pos, index: 0, total: mode === 'B' ? 1 : ROUND_SIZE, correct: 0, queue: [] });

    root.replaceChildren(
      h('section', { class: 'card' },
        h('h2', {}, 'L1 起手牌與位置（RFI）'),
        h('p', { class: 'muted small' }, '前面全棄牌時只有加注或棄牌，不 limp。答錯會顯示講解，可以馬上「重做同類題」。'),
        h('div', { class: 'menu' },
          h('div', { class: 'menu-item' },
            h('strong', {}, 'L1-A 單手 RFI'),
            h('span', { class: 'muted small' }, `${ROUND_SIZE} 題，每題 8 秒`),
            h('div', { class: 'row' }, posSelect,
              button('開始', () => start('A', (posSelect.value || undefined) as RfiPos | undefined)(), 'btn primary')),
          ),
          h('div', { class: 'menu-item' },
            h('strong', {}, 'L1-B 範圍矩陣'),
            h('span', { class: 'muted small' }, '標出整個開池範圍，180 秒；錯 ≤3 格且都是邊緣格才算通過'),
            h('div', { class: 'row' }, matrixSelect,
              button('開始', () => start('B', matrixSelect.value as RfiPos)(), 'btn primary')),
          ),
          h('div', { class: 'menu-item' },
            h('strong', {}, 'L1-E 面對 limper'),
            h('span', { class: 'muted small' }, `${ROUND_SIZE} 題（${L1E_POSITIONS.join('／')}），每題 10 秒`),
            h('div', { class: 'row' }, button('開始', start('E'), 'btn primary')),
          ),
          h('div', { class: 'menu-item' },
            h('strong', {}, 'L1-C 位置排序 · L1-D 位置概念'),
            h('div', { class: 'row' },
              button('排序', start('C'), 'btn'),
              button('概念', start('D'), 'btn'),
              button('混合練習', start('mix'), 'btn'),
            ),
          ),
        ),
      ),
      passCard(),
    );
  };

  // ── 一輪 ──
  const startRound = (round: Round): void => {
    if (round.index >= round.total) return showSummary(round);
    const q =
      round.queue.shift() ??
      (round.mode === 'B'
        ? makeL1B(round.pos ?? 'UTG')
        : nextL1Question(round.mode, { rng, sampler, pos: round.pos, index: round.index }));
    showQuestion(round, q);
  };

  const showQuestion = (round: Round, q: Question): void => {
    clear();
    const kind = kindOf(q);
    const limitMs = q.time_limit_s * 1000;
    const started = performance.now();
    const timerEl = h('span', { class: 'timer', role: 'timer' });
    const bar = h('div', { class: 'timebar' }, h('div', { class: 'timebar-fill' }));
    let done = false;

    const body = h('div', { class: 'qbody' });
    const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
    let matrix: MatrixHandle | null = null;
    let order: string[] = [];

    const finish = (response: unknown, timeout: boolean): void => {
      if (done) return;
      done = true;
      clear();
      const elapsed = Math.round(performance.now() - started);
      const result = gradeQuestion(q, response, RANGES, timeout);
      attempts.push({
        question_id: q.id,
        kind,
        pos: typeof q.stem.pos === 'string' ? q.stem.pos : undefined,
        correct: result.correct,
        response_time_ms: elapsed,
        timeout,
      });
      round.index++;
      if (result.correct) round.correct++;
      body.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = true));
      matrix?.setReadOnly(true);
      showFeedback(round, q, response, result, feedback, matrix, body);
    };

    const tick = (): void => {
      const left = Math.max(0, limitMs - (performance.now() - started));
      timerEl.textContent = `${Math.ceil(left / 1000)} 秒`;
      (bar.firstElementChild as HTMLElement).style.width = `${(left / limitMs) * 100}%`;
      bar.classList.toggle('low', left < Math.min(3000, limitMs * 0.25));
      if (left <= 0) finish(matrix ? matrix.getValue() : kind === 'L1-C' ? order : null, true);
    };
    const id = window.setInterval(tick, 200);
    stopTimer = () => window.clearInterval(id);

    if (q.type === 'single_choice') {
      const opts = h('div', { class: 'options' });
      for (const o of q.options ?? []) {
        opts.append(button(o.label_zh, () => finish(o.key, false), 'btn option'));
      }
      body.append(opts);
    } else if (q.type === 'ordering') {
      const picked = h('ol', { class: 'order-picked' });
      const chips = h('div', { class: 'options grid3' });
      const submit = button('送出', () => finish(order, false), 'btn primary');
      submit.disabled = true;
      const sync = (): void => {
        picked.replaceChildren(...order.map((p) => h('li', {}, p)));
        chips.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = order.includes(b.textContent ?? '')));
        submit.disabled = order.length !== (q.options?.length ?? 6);
      };
      for (const o of q.options ?? []) {
        chips.append(button(o.label_zh, () => {
          order = [...order, o.key];
          sync();
        }, 'btn option'));
      }
      body.append(chips, picked, h('div', { class: 'row' }, button('重排', () => {
        order = [];
        sync();
      }, 'btn ghost'), submit));
    } else if (q.type === 'matrix_click') {
      matrix = createMatrix({ cycle: RFI_CYCLE, label: q.prompt_zh });
      body.append(
        h('p', { class: 'muted small' }, '點一下切換 F／R；按住滑過可以連續塗。'),
        h('div', { class: 'matrix-wrap' }, matrix.el),
        createLegend(['R', 'F']),
        h('div', { class: 'row' }, button('交卷', () => finish(matrix!.getValue(), false), 'btn primary')),
      );
    }

    root.replaceChildren(
      h('section', { class: 'card question' },
        h('div', { class: 'qhead' },
          h('span', {}, h('span', { class: 'qtag' }, kind), h('span', { class: 'muted small' }, `　第 ${round.index + 1}／${round.total} 題`)),
          timerEl,
        ),
        bar,
        h('h2', { class: 'prompt' }, q.prompt_zh),
        body,
        feedback,
      ),
    );
    tick();
  };

  const showFeedback = (
    round: Round,
    q: Question,
    response: unknown,
    result: GradeResult,
    slot: HTMLElement,
    matrix: MatrixHandle | null,
    body: HTMLElement,
  ): void => {
    const correctKey = q.type === 'matrix_click' ? undefined : resolveAnswer(q, RANGES);
    const ex = explainL1(q, response, result, RANGES, correctKey);
    const verdict = result.timeout ? '逾時（算錯）' : result.correct ? '答對' : q.type === 'matrix_click' ? '未通過' : '答錯';

    // 單選題：標出正確與自己選的選項
    if (q.type === 'single_choice') {
      const keys = (q.options ?? []).map((o) => o.key);
      body.querySelectorAll<HTMLButtonElement>('.option').forEach((b, i) => {
        if (keys[i] === correctKey) b.classList.add('is-correct');
        else if (keys[i] === response) b.classList.add('is-wrong');
      });
    }

    const parts: Node[] = [
      h('p', { class: `verdict ${result.correct ? 'ok' : 'ng'}` }, verdict),
    ];
    if (q.type !== 'matrix_click') parts.push(h('p', {}, '正確答案：', h('strong', {}, ex.answer_zh)));
    if (result.matrix) {
      const m = result.matrix;
      parts.push(h('p', { class: 'small' },
        `格正確率 ${pct(m.cell_accuracy)}｜錯 ${m.wrong_cells.length} 格（非邊緣 ${m.missed_non_border} 格）｜組合加權誤差 ${pct(m.combo_weighted_error)}`));
      const marks = new Map<string, CellMark>();
      for (const w of m.wrong_cells) marks.set(w.hand, w.expected === 'R' ? 'missed' : 'wrong');
      matrix?.setMarks(marks);
      parts.push(h('p', { class: 'muted small' }, '✕ 紅白框：多標（應棄牌）；＋ 藍框：漏標（應加注）。'));
    }
    if (!result.correct || q.type !== 'matrix_click') parts.push(richText(ex.text));

    if (result.matrix && matrix) {
      const pos = q.stem.pos as RfiPos;
      const ref = createMatrix({ value: matrixOf(RANGES.ranges[rfiRef(pos)]!), readOnly: true, label: `${pos} 參考範圍` });
      const refWrap = h('div', { class: 'matrix-wrap', hidden: '' }, ref.el);
      const toggle = button('顯示參考範圍', () => {
        refWrap.hidden = !refWrap.hidden;
        toggle.textContent = refWrap.hidden ? '顯示參考範圍' : '隱藏參考範圍';
      }, 'btn ghost');
      parts.push(h('div', { class: 'row' }, toggle), refWrap);
    }

    const actions = h('div', { class: 'row' });
    const last = round.index >= round.total;
    actions.append(button(last ? '看結果' : '下一題', () => startRound(round), 'btn primary'));
    if (!result.correct) {
      actions.append(button('重做同類題', () => {
        round.total++;
        round.queue.unshift(similarQuestion(q, { rng, sampler }));
        startRound(round);
      }, 'btn'));
    }
    actions.append(button('回選單', showMenu, 'btn ghost'));
    parts.push(actions);
    slot.replaceChildren(...parts);
    (actions.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
    slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const showSummary = (round: Round): void => {
    clear();
    root.replaceChildren(
      h('section', { class: 'card' },
        h('h2', {}, '本輪結果'),
        h('p', { class: 'big' }, `${round.correct}／${round.total}`),
        h('div', { class: 'row' },
          button('再來一輪', () => startRound({ ...round, index: 0, total: round.mode === 'B' ? 1 : ROUND_SIZE, correct: 0, queue: [] }), 'btn primary'),
          button('回選單', showMenu, 'btn ghost'),
        ),
      ),
      passCard(),
    );
  };

  showMenu();
}

/** §5.1 L1 通關條件（只看本次開啟頁面的紀錄）。 */
function passCard(): HTMLElement {
  const r = checkL1Pass(attempts);
  const item = (ok: boolean, label: string, detail: string) =>
    h('li', { class: ok ? 'ok' : '' }, h('span', { class: 'mark', 'aria-hidden': 'true' }, '✓'),
      h('div', {}, label, h('div', { class: 'muted small' }, detail)));
  return h('section', { class: 'card' },
    h('h2', {}, r.passed ? 'L1 通關！' : 'L1 通關條件'),
    h('ul', { class: 'checks' },
      item(r.accuracy_ok, 'L1-A／L1-E 近 50 題 ≥ 95%',
        `已答 ${r.window_size}／50 題，不同題 ${r.distinct_in_window}（需 ≥40），正確率 ${pct(r.accuracy50)}`),
      item(r.matrix_ok, '五個位置的矩陣各連續通過 2 次',
        RFI_POSITIONS.map((p) => `${p} ${r.matrix_streaks[p]}`).join('｜')),
      item(r.time_ok, 'L1-A 平均答題 ≤ 6 秒',
        r.avg_time_s === null ? '還沒有 L1-A 紀錄' : `目前 ${r.avg_time_s.toFixed(1)} 秒`),
      item(r.counts_ok, '每個位置單手題至少 10 題',
        RFI_POSITIONS.map((p) => `${p} ${r.single_counts[p]}`).join('｜')),
    ),
    h('p', { class: 'muted small' }, '進度目前只存在這個分頁，重新整理會清除（本機儲存之後會加上）。'),
  );
}
