/** 可列印的 6-max 起手牌開牌總表（每格＝最早可開牌位置）。 */

import {
  CHART_POSITIONS,
  chartPositionStats,
  earliestOpenGrid,
  type EarliestPos,
} from '../../../src/chart';
import {
  FOUR_BET_IP_BB,
  FOUR_BET_OOP_BB,
  ISO_BASE_BB,
  ISO_PER_LIMPER_BB,
  OPEN_SIZE_NON_SB_BB,
  OPEN_SIZE_SB_BB,
  THREE_BET_IP_MULT,
  THREE_BET_OOP_MULT,
} from '../../../src/constants';
import { RANK_ORDER, handAt } from '../../../src/ranges';
import { RANGES } from '../data';
import { button, h } from './dom';

function posAttr(n: EarliestPos | null): string {
  return n === null ? 'fold' : String(n);
}

export function renderChartView(root: HTMLElement): void {
  const grid = earliestOpenGrid(RANGES);
  const stats = chartPositionStats(RANGES);
  const table = h('div', { class: 'open-chart', role: 'table', 'aria-label': '6-max 起手牌開牌總表' });

  const corner = h('div', { class: 'chart-axis', role: 'columnheader' }, '');
  table.append(corner);
  for (const rank of RANK_ORDER) {
    table.append(h('div', { class: 'chart-axis', role: 'columnheader' }, rank));
  }
  for (let row = 0; row < 13; row++) {
    table.append(h('div', { class: 'chart-axis', role: 'rowheader' }, RANK_ORDER[row]!));
    for (let col = 0; col < 13; col++) {
      const hand = handAt(row, col);
      const n = grid[row]![col] ?? null;
      const cell = h('div', {
        class: 'open-cell',
        role: 'cell',
        'data-pos': posAttr(n),
        'data-kind': row === col ? 'pair' : row < col ? 'suited' : 'offsuit',
        title: n ? `${hand}：從 ${CHART_POSITIONS[n - 1]} 起可開` : `${hand}：棄牌`,
      });
      cell.append(h('span', { class: 'hand' }, hand));
      if (n !== null) cell.append(h('span', { class: 'pos-n' }, String(n)));
      table.append(cell);
    }
  }

  const legend = h('ul', { class: 'chart-legend' });
  for (const row of stats) {
    const item = h('li', {}, 
      h('span', { class: 'chart-swatch', 'data-pos': String(row.n) }, String(row.n)),
      h('span', {}, `${row.n} ${row.pos}　開池 ${row.officialPct}%（${row.officialCombos} 組合）`),
    );
    legend.append(item);
  }
  legend.append(
    h('li', {},
      h('span', { class: 'chart-swatch', 'data-pos': 'fold' }, ''),
      h('span', {}, '棄牌（白底、不標數字）'),
    ),
  );

  const ip3 = OPEN_SIZE_NON_SB_BB * THREE_BET_IP_MULT;
  const oop3 = OPEN_SIZE_NON_SB_BB * THREE_BET_OOP_MULT;
  const sizes = h('section', { class: 'chart-sizes' },
    h('h3', {}, '下注大小'),
    h('ul', {},
      h('li', {}, `開池：非 SB ${OPEN_SIZE_NON_SB_BB}bb；SB ${OPEN_SIZE_SB_BB}bb。`),
      h('li', {}, `面對 limp：iso-raise 為 ${ISO_BASE_BB}bb + 每位 limper ${ISO_PER_LIMPER_BB}bb。`),
      h('li', {}, `3bet：有位置為開池的 ${THREE_BET_IP_MULT} 倍（${OPEN_SIZE_NON_SB_BB}bb → ${ip3}bb）；沒位置為 ${THREE_BET_OOP_MULT} 倍（${OPEN_SIZE_NON_SB_BB}bb → ${oop3}bb；SB 對 BTN 也用 ${oop3}bb）。`),
      h('li', {}, `4bet：有位置約 ${FOUR_BET_IP_BB}bb；沒位置約 ${FOUR_BET_OOP_BB}bb。5bet 為全下。`),
    ),
    h('p', { class: 'chart-source' }, '下注大小摘自課程規格第 0 章；範圍與百分比摘自 content/ranges/ranges.json（規格 v1.0）。'),
  );

  const sheet = h('div', { class: 'chart-sheet card' },
    h('header', { class: 'chart-head' },
      h('div', {},
        h('h2', {}, '6-max 起手牌開牌總表'),
        h('p', { class: 'muted small chart-lead' },
          '格內數字是最早可以開牌的位置：1 UTG、2 HJ、3 CO、4 SB、5 BTN。此順序依總表需求（SB＝4、BTN＝5），與翻前行動順序不同。右上同花、對角線對子、左下不同花。棄牌格為白底、不標數字。',
        ),
      ),
      button('列印', () => window.print(), 'btn primary no-print'),
    ),
    h('div', { class: 'open-chart-wrap' }, table),
    legend,
    sizes,
  );

  root.replaceChildren(sheet);
}
