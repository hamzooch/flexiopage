import { describe, expect, it } from 'vitest';
import { toSoldeUnits } from '../topup.service';

describe('toSoldeUnits', () => {
  it('converts the shop balance the same way for CFA, dinar and dollars', () => {
    expect(toSoldeUnits(8000, 'XOF', {})).toBe(1);
    expect(toSoldeUnits(30, 'TND', {})).toBe(1);
    expect(toSoldeUnits(10, 'USD', {})).toBe(10);
    expect(toSoldeUnits(0.1, 'USD', {})).toBeCloseTo(0.1);
  });
});
