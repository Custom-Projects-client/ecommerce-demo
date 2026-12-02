import type { Coupon, ShippingMethod } from '@prisma/client';

export const GST_RATE = 0.03;
export const FREE_STANDARD_SHIPPING_OVER = 5000;

export const SHIPPING_OPTIONS: Record<ShippingMethod, { label: string; fee: number; days: number; description: string }> = {
  STANDARD: { label: 'Standard insured delivery', fee: 99, days: 5, description: 'Free on orders above ₹5,000' },
  EXPRESS: { label: 'Express insured delivery', fee: 249, days: 2, description: 'Delivered in 1–2 business days' },
};

export function shippingFee(method: ShippingMethod, amountAfterDiscount: number): number {
  if (amountAfterDiscount <= 0) return 0;
  if (method === 'STANDARD' && amountAfterDiscount >= FREE_STANDARD_SHIPPING_OVER) return 0;
  return SHIPPING_OPTIONS[method].fee;
}

/** GST is included in the price; returns the GST portion of a GST-inclusive amount. */
export function includedGst(amount: number): number {
  return Math.round((amount * GST_RATE) / (1 + GST_RATE));
}

export type CouponCheck = { ok: true; discount: number } | { ok: false; reason: string };

export function evaluateCoupon(coupon: Coupon | null, subtotal: number, now = new Date()): CouponCheck {
  if (!coupon || !coupon.isActive) return { ok: false, reason: 'This coupon code is not valid' };
  if (now < coupon.startsAt) return { ok: false, reason: 'This coupon is not active yet' };
  if (now > coupon.expiresAt) return { ok: false, reason: 'This coupon has expired' };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, reason: 'This coupon has reached its usage limit' };
  }
  if (subtotal < coupon.minOrderValue) {
    return {
      ok: false,
      reason: `Add items worth ₹${(coupon.minOrderValue - subtotal).toLocaleString('en-IN')} more to use this coupon`,
    };
  }
  let discount =
    coupon.discountType === 'PERCENT' ? Math.floor((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount !== null) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, subtotal);
  return { ok: true, discount };
}

export interface Totals {
  subtotal: number;
  discount: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
  itemCount: number;
}

export function computeTotals(
  lines: { unitPrice: number; quantity: number }[],
  discount: number,
  method: ShippingMethod,
): Totals {
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const afterDiscount = Math.max(0, subtotal - discount);
  const fee = shippingFee(method, afterDiscount);
  return {
    subtotal,
    discount,
    shippingFee: fee,
    taxAmount: includedGst(afterDiscount),
    total: afterDiscount + fee,
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
  };
}

export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) added++; // skip Sundays
  }
  return d;
}
