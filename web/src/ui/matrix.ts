/**
 * 13×13 範圍矩陣元件（課程規格 §0.2、第 7 章第 5 項）。
 *
 * - 每格顯示手牌名稱與代碼文字，代碼另有顏色（色盲友善：不只靠顏色）。
 * - 觸控／滑鼠：按下的格子決定這一筆要塗的代碼（該格循環的下一個），
 *   之後滑過的格子都塗成同一個代碼，放開結束。不需要雙指或精準點擊。
 * - 鍵盤：每格是 button，Enter／Space 切換代碼。
 */

import {
  CODE_LABEL_ZH,
  RFI_CYCLE,
  cloneMatrix,
  filledMatrix,
  matrixCells,
  nextCode,
  paintCell,
  type Matrix,
} from '../../../src/matrix';
import { ACTION_CODES, type ActionCode } from '../../../src/ranges';

export type CellMark = 'wrong' | 'missed';

export interface MatrixOptions {
  value?: Matrix;
  cycle?: readonly ActionCode[];
  readOnly?: boolean;
  /** 給螢幕閱讀器的名稱，例如「UTG 開池範圍」。 */
  label?: string;
  onChange?: (value: Matrix) => void;
}

export interface MatrixHandle {
  readonly el: HTMLElement;
  getValue(): Matrix;
  setValue(value: Matrix): void;
  setReadOnly(readOnly: boolean): void;
  /** 標記多標（紅白框＋✕）與漏標（藍框＋＋）；傳 null 清除。 */
  setMarks(marks: ReadonlyMap<string, CellMark> | null): void;
}

export function createMatrix(options: MatrixOptions = {}): MatrixHandle {
  let value = cloneMatrix(options.value ?? filledMatrix());
  let readOnly = options.readOnly ?? false;
  const cycle = options.cycle ?? RFI_CYCLE;

  const grid = document.createElement('div');
  grid.className = 'matrix';
  grid.setAttribute('role', 'grid');
  if (options.label) grid.setAttribute('aria-label', options.label);

  const buttons: HTMLButtonElement[][] = [];
  const handOf = new Map<HTMLButtonElement, { row: number; col: number; hand: string }>();
  for (const cell of matrixCells()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cell';
    btn.dataset.row = String(cell.row);
    btn.dataset.col = String(cell.col);
    btn.dataset.kind = cell.row === cell.col ? 'pair' : cell.row < cell.col ? 'suited' : 'offsuit';
    const hand = document.createElement('span');
    hand.className = 'hand';
    hand.textContent = cell.hand;
    const code = document.createElement('span');
    code.className = 'code';
    btn.append(hand, code);
    (buttons[cell.row] ??= [])[cell.col] = btn;
    handOf.set(btn, cell);
    grid.append(btn);
  }

  const render = (row: number, col: number): void => {
    const btn = buttons[row]?.[col];
    const code = value[row]?.[col];
    if (!btn || !code) return;
    btn.dataset.code = code;
    const codeEl = btn.lastElementChild as HTMLElement;
    codeEl.textContent = code;
    btn.setAttribute('aria-label', `${handOf.get(btn)?.hand ?? ''}：${CODE_LABEL_ZH[code]}`);
  };
  const renderAll = (): void => {
    for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) render(r, c);
  };

  const applyReadOnly = (): void => {
    grid.classList.toggle('readonly', readOnly);
    for (const row of buttons) for (const btn of row) btn.disabled = readOnly;
  };

  const set = (row: number, col: number, code: ActionCode): void => {
    if (paintCell(value, row, col, code)) {
      render(row, col);
      options.onChange?.(cloneMatrix(value));
    }
  };

  const cellAt = (x: number, y: number): HTMLButtonElement | null => {
    const el = document.elementFromPoint(x, y);
    const btn = el instanceof Element ? el.closest('button.cell') : null;
    return btn instanceof HTMLButtonElement && handOf.has(btn) ? btn : null;
  };

  let paint: { pointerId: number; code: ActionCode } | null = null;

  grid.addEventListener('pointerdown', (e) => {
    if (readOnly || paint || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const btn = cellAt(e.clientX, e.clientY);
    const cell = btn ? handOf.get(btn) : undefined;
    if (!cell) return;
    e.preventDefault();
    const current = value[cell.row]?.[cell.col] ?? 'F';
    paint = { pointerId: e.pointerId, code: nextCode(current, cycle) };
    try {
      grid.setPointerCapture(e.pointerId);
    } catch {
      /* 某些瀏覽器在合成事件上會丟錯，忽略即可 */
    }
    set(cell.row, cell.col, paint.code);
  });

  grid.addEventListener('pointermove', (e) => {
    if (!paint || e.pointerId !== paint.pointerId) return;
    e.preventDefault();
    const btn = cellAt(e.clientX, e.clientY);
    const cell = btn ? handOf.get(btn) : undefined;
    if (cell) set(cell.row, cell.col, paint.code);
  });

  const end = (e: PointerEvent): void => {
    if (paint && e.pointerId === paint.pointerId) paint = null;
  };
  grid.addEventListener('pointerup', end);
  grid.addEventListener('pointercancel', end);

  // 鍵盤觸發的 click（detail === 0）才處理；指標點擊已由 pointerdown 處理。
  grid.addEventListener('click', (e) => {
    if (readOnly || e.detail !== 0) return;
    const btn = e.target instanceof Element ? e.target.closest('button.cell') : null;
    const cell = btn instanceof HTMLButtonElement ? handOf.get(btn) : undefined;
    if (!cell) return;
    set(cell.row, cell.col, nextCode(value[cell.row]?.[cell.col] ?? 'F', cycle));
  });

  renderAll();
  applyReadOnly();

  return {
    el: grid,
    getValue: () => cloneMatrix(value),
    setValue(next) {
      value = cloneMatrix(next);
      renderAll();
    },
    setReadOnly(next) {
      readOnly = next;
      paint = null;
      applyReadOnly();
    },
    setMarks(marks) {
      for (const row of buttons) {
        for (const btn of row) {
          const hand = handOf.get(btn)?.hand ?? '';
          const mark = marks?.get(hand);
          if (mark) btn.dataset.mark = mark;
          else delete btn.dataset.mark;
        }
      }
    },
  };
}

/** 代碼圖例（顏色 + 字母 + 中文）。 */
export function createLegend(codes: readonly ActionCode[] = ACTION_CODES): HTMLElement {
  const ul = document.createElement('ul');
  ul.className = 'legend';
  for (const code of codes) {
    const li = document.createElement('li');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.dataset.code = code;
    sw.textContent = code;
    li.append(sw, document.createTextNode(CODE_LABEL_ZH[code]));
    ul.append(li);
  }
  return ul;
}
