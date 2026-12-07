/** 6-max 座位順序圖：座位從按鈕順時針排列；每個座位同時標翻前與翻後行動順序（§0.1）。 */

import {
  POSTFLOP_ORDER,
  PREFLOP_ORDER,
  CLOCKWISE_FROM_BUTTON,
  seats,
  type Seat,
} from '../../../src/seats';
import { h } from './dom';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: Array<SVGElement | string>
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return el;
}

const W = 400;
const H = 400;
const CX = 200;
const CY = 188;
/** 座位中心所在的橢圓半徑。 */
const RX = 146;
const RY = 150;
/** 桌面橢圓半徑。 */
const TABLE_RX = 92;
const TABLE_RY = 76;
const BOX_W = 84;
const BOX_H = 72;

/** 第 i 個順時針座位（0＝BTN 在正下方）的中心座標。 */
function seatPoint(i: number): { x: number; y: number } {
  const a = (i * 60 * Math.PI) / 180;
  return { x: CX - RX * Math.sin(a), y: CY + RY * Math.cos(a) };
}

function numbered(order: readonly string[]): string {
  return order.map((s, i) => `${s} ${i + 1}`).join(' → ');
}

function seatGroup(seat: Seat, i: number): SVGGElement {
  const { x, y } = seatPoint(i);
  const w = BOX_W;
  const hgt = BOX_H;
  const g = svg('g', { class: `seat-node${seat.hasDealerButton ? ' is-btn' : ''}`, 'data-seat': seat.id });
  g.append(
    svg('rect', {
      class: 'seat-box',
      x: String(x - w / 2),
      y: String(y - hgt / 2),
      width: String(w),
      height: String(hgt),
      rx: '12',
    }),
    svg('text', { class: 'seat-id', x: String(x), y: String(y - 17), 'text-anchor': 'middle' }, seat.id),
    svg('text', { class: 'seat-zh', x: String(x), y: String(y - 2), 'text-anchor': 'middle' }, seat.nameZh),
  );

  const badge = (cls: string, label: string, n: number, by: number): void => {
    const bx = x - w / 2 + 5;
    const bw = w - 10;
    g.append(
      svg('rect', { class: `seat-badge ${cls}`, x: String(bx), y: String(by), width: String(bw), height: '18', rx: '6' }),
      svg('text', { class: `seat-badge-text ${cls}`, x: String(x), y: String(by + 13.5), 'text-anchor': 'middle' }, `${label} ${n}`),
    );
  };
  badge('pre', '翻前', seat.preflop, y + 4);
  badge('post', '翻後', seat.postflop, y + 25);

  if (seat.hasDealerButton) {
    // 莊家按鈕：放在桌面下緣與 BTN 座位之間的空隙。
    const dx = CX;
    const dy = ((CY + TABLE_RY) + (CY + RY - BOX_H / 2)) / 2;
    g.append(
      svg('circle', { class: 'dealer-chip', cx: String(dx), cy: String(dy), r: '11' }),
      svg('text', { class: 'dealer-chip-text', x: String(dx), y: String(dy + 4.5), 'text-anchor': 'middle' }, 'D'),
    );
  }
  return g;
}

export function createSeatDiagram(): HTMLElement {
  const root = svg('svg', {
    class: 'seat-diagram',
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label':
      `6-max 座位順序圖。座位從按鈕順時針：${CLOCKWISE_FROM_BUTTON.join('、')}。` +
      `翻前行動順序：${numbered(PREFLOP_ORDER)}。翻後行動順序：${numbered(POSTFLOP_ORDER)}。`,
  });
  root.append(svg('ellipse', { class: 'seat-table', cx: String(CX), cy: String(CY), rx: String(TABLE_RX), ry: String(TABLE_RY) }));
  root.append(svg('text', { class: 'seat-table-text', x: String(CX), y: String(CY - 4), 'text-anchor': 'middle' }, '6-max'));
  root.append(svg('text', { class: 'seat-table-sub', x: String(CX), y: String(CY + 14), 'text-anchor': 'middle' }, '座位從按鈕順時針'));
  seats().forEach((seat, i) => root.append(seatGroup(seat, i)));

  const legend = h('ul', { class: 'seat-legend' },
    h('li', {}, h('span', { class: 'seat-key pre' }, '翻前'), `翻前行動順序：${numbered(PREFLOP_ORDER)}`),
    h('li', {}, h('span', { class: 'seat-key post' }, '翻後'), `翻後行動順序：${numbered(POSTFLOP_ORDER)}`),
  );

  const caption = h('p', { class: 'seat-caption' },
    `座位從按鈕（BTN）開始順時針排列：${CLOCKWISE_FROM_BUTTON.join(' → ')}。`,
    '每個座位的兩個數字是',
    h('strong', {}, '行動順序'),
    '：藍色「翻前」是翻牌前的行動順序，金色「翻後」是翻牌後的行動順序（依課程規格 §0.1）。',
    '順時針的座位排列不是行動順序：翻前由 UTG 先行動，翻後由小盲先行動、按鈕最後。',
    'BTN 上方的白色 ', h('span', { class: 'dealer-inline' }, 'D'), ' 圓片是莊家按鈕。',
  );

  return h('section', { class: 'card seat-card' },
    h('h2', {}, '6-max 座位順序'),
    h('div', { class: 'seat-diagram-wrap' }, root),
    legend,
    caption,
  );
}
