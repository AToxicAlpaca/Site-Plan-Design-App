import { describe, expect, it } from 'vitest';
import { fmtM, fmtNum, today } from './format';

describe('number formatting (style guide, Writing mechanics)', () => {
  it('uses no separator up to four digits and thin-space groups from five', () => {
    expect(fmtNum(5500, 0)).toBe('5500');
    expect(fmtNum(30480, 0)).toBe('30\u2009480');
    expect(fmtNum(1234567.89, 1)).toBe('1\u2009234\u2009567.9');
  });

  it('uses a true minus sign and a leading zero', () => {
    expect(fmtNum(-12.5)).toBe('\u221212.5');
    expect(fmtNum(0.25, 2)).toBe('0.25');
    expect(fmtNum(-0.01, 1)).toBe('0');
  });

  it('keeps the unit on a non-breaking space', () => {
    expect(fmtM(15.24)).toBe('15.2\u00a0m');
    expect(fmtM(457.2)).toBe('457\u00a0m');
  });

  it('gives today as YYYY-MM-DD', () => {
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
