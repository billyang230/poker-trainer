import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { gradeMatrix } from '../src/grading';
import {
  HandSampler,
  L1D_BANK,
  L1E_POSITIONS,
  LIMP_NOTE,
  RFI_POSITIONS,
  addedLayer,
  checkL1Pass,
  explainL1,
  l1Reason,
  makeL1A,
  makeL1B,
  makeL1C,
  makeL1E,
  nextL1Question,
  rfiRef,
  similarQuestion,
  type L1Attempt,
  type RfiPos,
} from '../src/l1';
import { cloneMatrix, filledMatrix, handPosition, matrixCells } from '../src/matrix';
import { checkQuestionConsistency, gradeQuestion, resolveAnswer, type Question } from '../src/questions';
import { actionFor, loadRangeFile } from '../src/ranges';
import { seededRng } from '../src/rng';
import { TemplateError, fillTemplate, templateVarNames, TEMPLATES, type TemplateId } from '../src/templates';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ranges = loadRangeFile(JSON.parse(readFileSync(join(root, 'content', 'ranges', 'ranges.json'), 'utf8')));
const examples = JSON.parse(readFileSync(join(root, 'content', 'questions', 'L1.json'), 'utf8')) as Question[];

const VAR_LEAK = /\{[a-z_]+\}/;

describe('spec L1 example questions (ch.4 L1, ch.7.4)', () => {
  it('pass the bank consistency check', () => {
    expect(() => checkQuestionConsistency(examples, ranges)).not.toThrow();
  });

  it('grade KQo at UTG as an open', () => {
    const q = examples.find((e) => e.id === 'L1-A-0001')!;
    expect(resolveAnswer(q, ranges)).toBe('R');
    expect(gradeQuestion(q, 'R', ranges).correct).toBe(true);
    expect(gradeQuestion(q, 'F', ranges).correct).toBe(false);
  });

  it('grade 66 at HJ as an open', () => {
    const q = examples.find((e) => e.id === 'L1-A-0002')!;
    expect(gradeQuestion(q, 'R', ranges).correct).toBe(true);
    expect(gradeQuestion(q, 'F', ranges).correct).toBe(false);
  });

  it('treat a timeout as wrong even with the right key (§2.4)', () => {
    const q = examples.find((e) => e.id === 'L1-A-0001')!;
    const r = gradeQuestion(q, 'R', ranges, true);
    expect(r.correct).toBe(false);
    expect(r.timeout).toBe(true);
  });

  it('grade the BTN matrix example against RFI_BTN', () => {
    const q = examples.find((e) => e.id === 'L1-B-0001')!;
    const truth = ranges.ranges.RFI_BTN!.matrix;
    expect(gradeQuestion(q, cloneMatrix(truth), ranges).correct).toBe(true);
  });

  it('fill the example explain vars exactly as the spec lists them', () => {
    for (const id of ['L1-A-0001', 'L1-A-0002']) {
      const q = examples.find((e) => e.id === id)!;
      const ours = makeL1A(q.stem.pos as RfiPos, q.stem.hand as string);
      const text = explainL1(ours, 'F', gradeQuestion(ours, 'F', ranges), ranges, 'R').text;
      expect(text).toContain(`${q.explain.vars.pct}%（${q.explain.vars.combos} 組合）`);
      expect(text).toContain('加注 2.5bb');
    }
  });

  it('reject a bank whose answer.value disagrees with the table', () => {
    const bad = structuredClone(examples);
    bad[0]!.answer.value = 'F';
    expect(() => checkQuestionConsistency(bad, ranges)).toThrow();
  });
});

describe('matrix grading (§2.2)', () => {
  const chart = ranges.ranges.RFI_UTG!;
  const flip = (m: ReturnType<typeof cloneMatrix>, hand: string) => {
    const p = handPosition(hand)!;
    m[p.row]![p.col] = m[p.row]![p.col] === 'R' ? 'F' : 'R';
  };
  const border = chart.borderline;
  const nonBorder = matrixCells().map((c) => c.hand).find((h) => !border.includes(h))!;

  it('passes a perfect matrix with 100% cell accuracy', () => {
    const g = gradeMatrix(chart, cloneMatrix(chart.matrix));
    expect(g).toMatchObject({ passed: true, cell_accuracy: 1, missed_non_border: 0, combo_weighted_error: 0 });
  });

  it('passes up to 3 wrong borderline cells', () => {
    const m = cloneMatrix(chart.matrix);
    for (const h of border.slice(0, 3)) flip(m, h);
    const g = gradeMatrix(chart, m);
    expect(g.passed).toBe(true);
    expect(g.wrong_cells).toHaveLength(3);
    expect(g.cell_accuracy).toBeCloseTo(166 / 169);
  });

  it('fails with 4 wrong borderline cells', () => {
    const m = cloneMatrix(chart.matrix);
    for (const h of border.slice(0, 4)) flip(m, h);
    expect(gradeMatrix(chart, m).passed).toBe(false);
  });

  it('fails with a single non-borderline mistake and reports it', () => {
    const m = cloneMatrix(chart.matrix);
    flip(m, nonBorder);
    const g = gradeMatrix(chart, m);
    expect(g.passed).toBe(false);
    expect(g.missed_non_border).toBe(1);
    expect(g.wrong_cells[0]).toMatchObject({ hand: nonBorder, borderline: false });
  });

  it('weights errors by combos', () => {
    const m = cloneMatrix(chart.matrix);
    flip(m, 'AKo');
    expect(gradeMatrix(chart, m).combo_weighted_error).toBeCloseTo(12 / 1326);
  });

  it('fails on timeout even when perfect', () => {
    expect(gradeMatrix(chart, cloneMatrix(chart.matrix), undefined, true).passed).toBe(false);
  });
});

describe('L1 question generation and answers', () => {
  it('answers every L1-A straight from the RFI table', () => {
    for (const pos of RFI_POSITIONS) {
      for (const { hand } of matrixCells()) {
        const q = makeL1A(pos, hand);
        expect(resolveAnswer(q, ranges)).toBe(actionFor(ranges.ranges[rfiRef(pos)]!, hand));
      }
    }
  });

  it('uses 3bb for SB opens and 2.5bb elsewhere', () => {
    expect(makeL1A('SB', 'AA').options?.[0]?.label_zh).toBe('加注 3bb');
    expect(makeL1A('CO', 'AA').options?.[0]?.label_zh).toBe('加注 2.5bb');
  });

  it('L1-E isolates exactly the RFI range and never accepts limp/call', () => {
    for (const pos of L1E_POSITIONS) {
      for (const { hand } of matrixCells()) {
        const q = makeL1E(pos, hand);
        const want = actionFor(ranges.ranges[rfiRef(pos)]!, hand) === 'R' ? 'ISO' : 'FOLD';
        expect(gradeQuestion(q, want, ranges).correct).toBe(true);
        expect(gradeQuestion(q, 'CALL', ranges).correct).toBe(false);
      }
    }
  });

  it('adds the limp note when the player limps', () => {
    const q = makeL1E('CO', 'AA');
    const text = explainL1(q, 'CALL', gradeQuestion(q, 'CALL', ranges), ranges, 'ISO').text;
    expect(text).toContain(LIMP_NOTE);
  });

  it('grades L1-C ordering in both streets', () => {
    const rng = seededRng(1);
    const pre = makeL1C('preflop', rng);
    expect(gradeQuestion(pre, ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'], ranges).correct).toBe(true);
    expect(gradeQuestion(pre, ['HJ', 'UTG', 'CO', 'BTN', 'SB', 'BB'], ranges).correct).toBe(false);
    const post = makeL1C('postflop', rng);
    expect(gradeQuestion(post, ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'], ranges).correct).toBe(true);
    expect(post.options?.map((o) => o.key)).not.toEqual(['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN']);
  });

  it('keeps the L1-D bank consistent with its options', () => {
    expect(new Set(L1D_BANK.map((q) => q.id)).size).toBe(L1D_BANK.length);
    for (const q of L1D_BANK) {
      expect(q.options?.some((o) => o.key === q.answer.value), q.id).toBe(true);
    }
    const last = L1D_BANK.find((q) => q.prompt_zh.startsWith('翻後誰最後'))!;
    expect(gradeQuestion(last, 'BTN', ranges).correct).toBe(true);
  });
});

describe('explanations never leak {var} (ch.7.6)', () => {
  it('fills every L1-A / L1-E explanation for every hand and position', () => {
    for (const pos of RFI_POSITIONS) {
      for (const { hand } of matrixCells()) {
        for (const q of [makeL1A(pos, hand), ...((L1E_POSITIONS as readonly string[]).includes(pos) ? [makeL1E(pos, hand)] : [])]) {
          const correct = resolveAnswer(q, ranges);
          const text = explainL1(q, 'F', gradeQuestion(q, 'F', ranges), ranges, correct).text;
          expect(text, `${q.id}`).not.toMatch(VAR_LEAK);
          expect(text).not.toContain('undefined');
        }
      }
    }
  });

  it('fills matrix explanations for empty and perfect answers', () => {
    for (const pos of RFI_POSITIONS) {
      const q = makeL1B(pos);
      for (const resp of [cloneMatrix(ranges.ranges[rfiRef(pos)]!.matrix), filledMatrix()]) {
        const g = gradeQuestion(q, resp, ranges);
        const text = explainL1(q, resp, g, ranges, undefined).text;
        expect(text).not.toMatch(VAR_LEAK);
      }
    }
  });

  it('throws on a missing template variable instead of showing it', () => {
    expect(() => fillTemplate('L1.rfi.wrong', { hand: 'AA', pos: 'UTG' })).toThrow(TemplateError);
    expect(() => fillTemplate('nope', {})).toThrow(TemplateError);
    for (const id of Object.keys(TEMPLATES) as TemplateId[]) {
      const vars = Object.fromEntries(templateVarNames(id).map((n) => [n, 'x']));
      expect(fillTemplate(id, vars)).not.toMatch(VAR_LEAK);
    }
  });
});

describe('L1 reason rules', () => {
  it('rule 1: new layer hands name the previous position', () => {
    expect(l1Reason(ranges, 'HJ', '66')).toContain('從 UTG 再放寬一級');
    expect(addedLayer(ranges, 'HJ', 'UTG')).toContain('66');
  });

  it('rule 2: hands that open one seat later', () => {
    expect(l1Reason(ranges, 'UTG', '66')).toContain('要等到 HJ 才能開');
    expect(l1Reason(ranges, 'UTG', '66')).toContain('5 位玩家');
  });

  it('rule 3: far-away trash', () => {
    expect(l1Reason(ranges, 'UTG', '72o')).toContain('期望值為負');
  });
});

describe('§2.5 hand sampling', () => {
  it('never repeats a hand within 10 questions', () => {
    const sampler = new HandSampler(seededRng(42), ranges);
    const seq: string[] = [];
    for (let i = 0; i < 500; i++) seq.push(sampler.next(RFI_POSITIONS[i % 5]!));
    for (let i = 0; i + 10 <= seq.length; i++) {
      expect(new Set(seq.slice(i, i + 10)).size).toBe(10);
    }
  });

  it('draws roughly 50/30/20 from border / inside / outside', () => {
    const sampler = new HandSampler(seededRng(7), ranges);
    const b = sampler.buckets('CO');
    const counts = { border: 0, inside: 0, outside: 0 };
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const h = sampler.next('CO');
      if (b.border.includes(h)) counts.border++;
      else if (b.inside.includes(h)) counts.inside++;
      else counts.outside++;
    }
    expect(counts.border / n).toBeCloseTo(0.5, 1);
    expect(counts.inside / n).toBeCloseTo(0.3, 1);
    expect(counts.outside / n).toBeCloseTo(0.2, 1);
  });

  it('is deterministic for a given seed', () => {
    const run = () => {
      const s = new HandSampler(seededRng(3), ranges);
      return Array.from({ length: 20 }, () => s.next('UTG'));
    };
    expect(run()).toEqual(run());
  });

  it('mix mode yields valid L1 questions; similarQuestion keeps type and seat', () => {
    const rng = seededRng(9);
    const sampler = new HandSampler(rng, ranges);
    for (let i = 0; i < 60; i++) {
      const q = nextL1Question('mix', { rng, sampler, index: i });
      expect(q.id).toMatch(/^L1-[ACDE]-/);
      const s = similarQuestion(q, { rng, sampler });
      expect(s.id.slice(0, 4)).toBe(q.id.slice(0, 4));
      if (q.stem.pos) expect(s.stem.pos).toBe(q.stem.pos);
    }
  });
});

describe('§5.1 L1 pass check', () => {
  const single = (i: number, ok = true, ms = 4000, pos: RfiPos = RFI_POSITIONS[i % 5]!): L1Attempt => ({
    question_id: `L1-A-${pos}-${i}`,
    kind: 'L1-A',
    pos,
    correct: ok,
    response_time_ms: ms,
    timeout: false,
  });
  const matrix = (pos: RfiPos, ok: boolean): L1Attempt => ({
    question_id: `L1-B-${pos}`,
    kind: 'L1-B',
    pos,
    correct: ok,
    response_time_ms: 60000,
    timeout: false,
  });
  const allMatrices = RFI_POSITIONS.flatMap((p) => [matrix(p, true), matrix(p, true)]);

  it('passes when every condition holds', () => {
    const r = checkL1Pass([...Array.from({ length: 50 }, (_, i) => single(i)), ...allMatrices]);
    expect(r).toMatchObject({ passed: true, accuracy50: 1, window_size: 50 });
  });

  it('needs at least 50 attempts', () => {
    expect(checkL1Pass([...Array.from({ length: 49 }, (_, i) => single(i)), ...allMatrices]).accuracy_ok).toBe(false);
  });

  it('needs ≥95% (3 misses in 50 fails)', () => {
    const atts = Array.from({ length: 50 }, (_, i) => single(i, i >= 3));
    expect(checkL1Pass([...atts, ...allMatrices]).accuracy_ok).toBe(false);
    const ok = Array.from({ length: 50 }, (_, i) => single(i, i >= 2));
    expect(checkL1Pass([...ok, ...allMatrices]).accuracy_ok).toBe(true);
  });

  it('needs ≥40 distinct questions in the window', () => {
    const atts = Array.from({ length: 50 }, (_, i) => ({ ...single(i), question_id: `q${i % 30}` }));
    expect(checkL1Pass([...atts, ...allMatrices]).accuracy_ok).toBe(false);
  });

  it('needs two consecutive matrix passes per position', () => {
    const base = Array.from({ length: 50 }, (_, i) => single(i));
    const broken = [...allMatrices, matrix('CO', false), matrix('CO', true)];
    const r = checkL1Pass([...base, ...broken]);
    expect(r.matrix_streaks.CO).toBe(1);
    expect(r.matrix_ok).toBe(false);
  });

  it('needs L1-A average time ≤ 6s, counting timeouts as the 8s limit', () => {
    const slow = Array.from({ length: 50 }, (_, i) => single(i, true, 6500));
    expect(checkL1Pass([...slow, ...allMatrices]).time_ok).toBe(false);
    const withTimeouts = Array.from({ length: 50 }, (_, i) => ({ ...single(i, true, 1000), timeout: i < 25 }));
    const r = checkL1Pass([...withTimeouts, ...allMatrices]);
    expect(r.avg_time_s).toBeCloseTo(4.5);
    expect(r.accuracy_ok).toBe(false);
  });

  it('needs at least 10 single-hand questions per position', () => {
    const atts = Array.from({ length: 50 }, (_, i) => single(i, true, 4000, i < 46 ? 'UTG' : RFI_POSITIONS[(i % 4) + 1]!));
    const r = checkL1Pass([...atts, ...allMatrices]);
    expect(r.counts_ok).toBe(false);
  });
});
