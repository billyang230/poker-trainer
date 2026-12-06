export type Position = 'UTG' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB';
export type RangeAction = 'RFI' | 'VS_OPEN' | 'VS_3BET' | 'VS_4BET';

export interface RangeChart {
  id: string;
  game: 'holdem';
  tableSize: 6;
  action: RangeAction;
  position: Position;
  vsPosition?: Position;
  stakes: string;
  provisional: boolean;
  source: string;
  spec: string;
  notchAdded?: string[];
  hands: string[];
  comboCount: number;
  percentOfHands: number;
}

const RANK_ORDER = 'AKQJT98765432';

function rankIndex(rank: string): number {
  const i = RANK_ORDER.indexOf(rank);
  if (i < 0) throw new Error(`Invalid rank: ${rank}`);
  return i;
}

/** 正規化成 AA / AKs / AKo。較高點數在前。 */
export function normalizeHand(raw: string): string {
  const s = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (s.length === 2) {
    const [a, b] = s;
    if (!a || !b) throw new Error(`Invalid hand: ${raw}`);
    if (a !== b) throw new Error(`Unsuited/offsuit must end with s or o: ${raw}`);
    rankIndex(a);
    return `${a}${b}`;
  }
  if (s.length === 3 && (s.endsWith('S') || s.endsWith('O'))) {
    const a = s[0];
    const b = s[1];
    const suffix = s[2] === 'S' ? 's' : 'o';
    if (!a || !b) throw new Error(`Invalid hand: ${raw}`);
    if (a === b) throw new Error(`Pairs must be two characters: ${raw}`);
    const [hi, lo] = rankIndex(a) <= rankIndex(b) ? [a, b] : [b, a];
    return `${hi}${lo}${suffix}`;
  }
  throw new Error(`Invalid hand: ${raw}`);
}

export function isInRange(chart: RangeChart, hand: string): boolean {
  return chart.hands.includes(normalizeHand(hand));
}

export function comboCountOf(hand: string): number {
  const n = normalizeHand(hand);
  if (n.length === 2) return 6;
  if (n.endsWith('s')) return 4;
  return 12;
}

export function totalCombos(hands: readonly string[]): number {
  return hands.reduce((sum, h) => sum + comboCountOf(h), 0);
}

export function assertChartIntegrity(chart: RangeChart): void {
  const unique = new Set(chart.hands.map((h) => normalizeHand(h)));
  if (unique.size !== chart.hands.length) {
    throw new Error(`${chart.id}: duplicate or unnormalized hands`);
  }
  const expected = totalCombos(chart.hands);
  if (expected !== chart.comboCount) {
    throw new Error(`${chart.id}: comboCount ${chart.comboCount} != ${expected}`);
  }
}
