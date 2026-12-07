/** 範圍表檢視：依範圍 id 著色顯示參考範圍，另附一張可自由塗色的練習矩陣。 */

import { FULL_CYCLE, RFI_CYCLE, filledMatrix, matrixOf } from '../../../src/matrix';
import { RANGE_IDS, type ActionCode, type RangeId } from '../../../src/ranges';
import { RANGES } from '../data';
import { button, h } from './dom';
import { createLegend, createMatrix } from './matrix';
import { createSeatDiagram } from './seatsView';

function codesIn(id: RangeId): ActionCode[] {
  const chart = RANGES.ranges[id]!;
  return [...(Object.keys(chart.actions) as ActionCode[]), 'F'];
}

function summary(id: RangeId): string {
  const chart = RANGES.ranges[id]!;
  const parts = Object.entries(chart.combos).map(([code, n]) => `${code} ${n} 組合（${chart.pct[code as ActionCode]}%）`);
  return `${chart.desc}｜${parts.join('、')}`;
}

export function renderRangeView(root: HTMLElement): void {
  // 參考範圍
  const select = h('select', { id: 'range-select', 'aria-label': '選擇範圍' });
  for (const id of RANGE_IDS) select.append(h('option', { value: id }, id));
  const desc = h('p', { class: 'muted small' });
  const ref = createMatrix({ value: matrixOf(RANGES.ranges.RFI_UTG!), readOnly: true, label: '參考範圍' });
  const legendSlot = h('div');
  const show = (id: RangeId): void => {
    ref.setValue(matrixOf(RANGES.ranges[id]!));
    desc.textContent = summary(id);
    legendSlot.replaceChildren(createLegend(codesIn(id)));
  };
  select.addEventListener('change', () => show(select.value as RangeId));
  show('RFI_UTG');

  // 練習塗色
  let cycle: readonly ActionCode[] = RFI_CYCLE;
  const slot = h('div');
  let pad = createMatrix({ cycle, label: '練習矩陣' });
  const rebuild = (): void => {
    pad = createMatrix({ value: pad.getValue(), cycle, label: '練習矩陣' });
    slot.replaceChildren(pad.el);
  };
  slot.append(pad.el);
  const mode = h('select', { 'aria-label': '塗色模式' },
    h('option', { value: 'rfi' }, 'RFI：只循環 F／R'),
    h('option', { value: 'full' }, '六碼：F→R→C→3→4→5'),
  );
  mode.addEventListener('change', () => {
    cycle = mode.value === 'full' ? FULL_CYCLE : RFI_CYCLE;
    rebuild();
  });

  root.replaceChildren(
    createSeatDiagram(),
    h('section', { class: 'card' },
      h('h2', {}, '參考範圍'),
      h('label', { class: 'field' }, '範圍 ', select),
      desc,
      h('div', { class: 'matrix-wrap' }, ref.el),
      legendSlot,
    ),
    h('section', { class: 'card' },
      h('h2', {}, '練習塗色'),
      h('p', { class: 'muted small' }, '按住一格往旁邊滑，會連續塗成同一個代碼；再點一次可改回。'),
      h('label', { class: 'field' }, '模式 ', mode),
      h('div', { class: 'matrix-wrap' }, slot),
      h('div', { class: 'row' }, button('全部清成 F', () => pad.setValue(filledMatrix()), 'btn ghost')),
    ),
  );
}
