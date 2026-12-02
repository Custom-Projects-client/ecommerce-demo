import { describe, expect, it } from 'vitest';
import { couponLabel, formatCardNumber, formatExpiry, formatINR, plural } from './format';

describe('format helpers', () => {
  it('formats rupees with Indian digit grouping', () => {
    expect(formatINR(123456)).toBe('₹1,23,456');
    expect(formatINR(999)).toBe('₹999');
  });
  it('groups card numbers and expiry while typing', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42a42')).toBe('4242');
    expect(formatExpiry('1230')).toBe('12/30');
    expect(formatExpiry('1')).toBe('1');
  });
  it('labels coupons and pluralises', () => {
    expect(couponLabel({ discountType: 'PERCENT', value: 10, maxDiscount: 2000 })).toBe('10% off up to ₹2,000');
    expect(couponLabel({ discountType: 'FLAT', value: 500, maxDiscount: null })).toBe('₹500 off');
    expect(plural(1, 'item')).toBe('1 item');
    expect(plural(3, 'item')).toBe('3 items');
  });
});
