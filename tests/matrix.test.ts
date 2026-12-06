import { describe, expect, it } from 'vitest';
import {
  FULL_CYCLE,
  RFI_CYCLE,
  cycleFor,
  filledMatrix,
  handPosition,
  matrixCells,
  matrixCodeAt,
  nextCode,
  paintCell,
} from '../src/matrix';
import { handAt } from '../src/ranges';

describe('matrix layout (§0.2)', () => {
  it('lists 169 cells with suited top-right, pairs on the diagonal, offsuit bottom-left', () => {
    const cells = matrixCells();
    expect(cells).toHaveLength(169);
    expect(cells[0]).toEqual({ row: 0, col: 0, hand: 'AA' });
    expect(cells[1]?.hand).toBe('AKs');
    expect(cells[13]?.hand).toBe('AKo');
    expect(cells[168]?.hand).toBe('22');
    expect(new Set(cells.map((c) => c.hand)).size).toBe(169);
  });

  it('maps hands back to their cell', () => {
    for (const { row, col, hand } of matrixCells()) {
      expect(handPosition(hand)).toEqual({ row, col });
    }
    expect(handPosition('KAs')).toBeUndefined();
    expect(handPosition('AAs')).toBeUndefined();
    expect(handPosition('XX')).toBeUndefined();
  });
});

describe('code cycling and painting', () => {
  it('RFI mode cycles only F and R', () => {
    expect(nextCode('F', RFI_CYCLE)).toBe('R');
    expect(nextCode('R', RFI_CYCLE)).toBe('F');
    expect(nextCode('C', RFI_CYCLE)).toBe('F');
  });

  it('full mode walks through all six codes', () => {
    const seen = new Set<string>();
    let code = FULL_CYCLE[0]!;
    for (let i = 0; i < 6; i++) {
      seen.add(code);
      code = nextCode(code, FULL_CYCLE);
    }
    expect(seen.size).toBe(6);
    expect(code).toBe('F');
  });

  it('normalizes codes_allowed with F first', () => {
    expect(cycleFor(['R', 'F'])).toEqual(['F', 'R']);
    expect(cycleFor(['C', '3', 'F', 'X'])).toEqual(['F', '3', 'C']);
  });

  it('paints a cell and reports changes', () => {
    const m = filledMatrix();
    expect(paintCell(m, 0, 1, 'R')).toBe(true);
    expect(paintCell(m, 0, 1, 'R')).toBe(false);
    expect(matrixCodeAt(m, handAt(0, 1))).toBe('R');
    expect(paintCell(m, 13, 0, 'R')).toBe(false);
  });
});
