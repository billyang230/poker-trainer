/**
 * 6-max 座位排列與行動順序（課程規格 §0.1）。
 * - 座位從按鈕（BTN）開始順時針排列：BTN → SB → BB → UTG → HJ → CO。
 * - 翻前行動順序：UTG → HJ → CO → BTN → SB → BB。
 * - 翻後行動順序：SB → BB → UTG → HJ → CO → BTN。
 */

export const SEAT_IDS = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'] as const;
export type SeatId = (typeof SEAT_IDS)[number];

/** 座位在桌上的順時針排列，從按鈕開始（不是行動順序）。 */
export const CLOCKWISE_FROM_BUTTON: readonly SeatId[] = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'];

/** §0.1 翻前行動順序。 */
export const PREFLOP_ORDER: readonly SeatId[] = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];

/** §0.1 翻後行動順序。 */
export const POSTFLOP_ORDER: readonly SeatId[] = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];

export const SEAT_NAME_ZH: Record<SeatId, string> = {
  BTN: '按鈕位',
  SB: '小盲',
  BB: '大盲',
  UTG: '槍口位',
  HJ: '劫位',
  CO: '關煞位',
};

export interface Seat {
  id: SeatId;
  nameZh: string;
  /** 從按鈕開始順時針數的座位序號（1–6）。只表示排列，不表示行動順序。 */
  clockwiseIndex: number;
  /** 翻前行動順序（1–6），依 §0.1。 */
  preflop: number;
  /** 翻後行動順序（1–6），依 §0.1。 */
  postflop: number;
  /** 是否持有莊家按鈕。 */
  hasDealerButton: boolean;
}

function orderOf(order: readonly SeatId[], id: SeatId): number {
  const idx = order.indexOf(id);
  if (idx === -1) throw new Error(`seat ${id} not in order`);
  return idx + 1;
}

export function seats(): Seat[] {
  return CLOCKWISE_FROM_BUTTON.map((id, i) => ({
    id,
    nameZh: SEAT_NAME_ZH[id],
    clockwiseIndex: i + 1,
    preflop: orderOf(PREFLOP_ORDER, id),
    postflop: orderOf(POSTFLOP_ORDER, id),
    hasDealerButton: id === 'BTN',
  }));
}
