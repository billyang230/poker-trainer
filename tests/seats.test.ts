import { describe, expect, it } from 'vitest';
import {
  CLOCKWISE_FROM_BUTTON,
  POSTFLOP_ORDER,
  PREFLOP_ORDER,
  SEAT_IDS,
  seats,
} from '../src/seats';

describe('6-max seats (§0.1)', () => {
  it('arranges seats clockwise starting from the button', () => {
    expect([...CLOCKWISE_FROM_BUTTON]).toEqual(['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO']);
  });

  it('follows the spec preflop order UTG → HJ → CO → BTN → SB → BB', () => {
    expect([...PREFLOP_ORDER]).toEqual(['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
  });

  it('follows the spec postflop order SB → BB → UTG → HJ → CO → BTN', () => {
    expect([...POSTFLOP_ORDER]).toEqual(['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN']);
  });

  it('numbers each seat with both action orders and marks the dealer button', () => {
    const byId = Object.fromEntries(seats().map((s) => [s.id, s]));
    expect([byId.UTG!.preflop, byId.HJ!.preflop, byId.CO!.preflop, byId.BTN!.preflop, byId.SB!.preflop, byId.BB!.preflop])
      .toEqual([1, 2, 3, 4, 5, 6]);
    expect([byId.SB!.postflop, byId.BB!.postflop, byId.UTG!.postflop, byId.HJ!.postflop, byId.CO!.postflop, byId.BTN!.postflop])
      .toEqual([1, 2, 3, 4, 5, 6]);
    expect(seats().filter((s) => s.hasDealerButton).map((s) => s.id)).toEqual(['BTN']);
  });

  it('uses each seat exactly once in every ordering', () => {
    for (const order of [CLOCKWISE_FROM_BUTTON, PREFLOP_ORDER, POSTFLOP_ORDER]) {
      expect(new Set(order).size).toBe(6);
      expect([...order].sort()).toEqual([...SEAT_IDS].sort());
    }
  });
});
