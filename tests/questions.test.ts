import { describe, expect, it } from 'vitest';
import { QuestionLoadError, resolveRangeRef } from '../src/questions';

describe('resolveRangeRef', () => {
  it('uses the official answer.range_ref field', () => {
    expect(resolveRangeRef({ range_ref: 'RFI_UTG' })).toBe('RFI_UTG');
  });

  it('accepts legacy answer_ref as an alias', () => {
    expect(resolveRangeRef({ answer_ref: 'BB_vs_BTN' })).toBe('BB_vs_BTN');
  });

  it('returns the official value when both fields agree', () => {
    expect(resolveRangeRef({ range_ref: 'RFI_HJ', answer_ref: 'RFI_HJ' })).toBe('RFI_HJ');
  });

  it('throws when the official field and the alias disagree', () => {
    expect(() => resolveRangeRef({ range_ref: 'RFI_UTG', answer_ref: 'RFI_HJ' })).toThrow(QuestionLoadError);
  });

  it('returns undefined when neither field is set', () => {
    expect(resolveRangeRef({})).toBeUndefined();
  });
});
