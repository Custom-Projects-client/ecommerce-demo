import { describe, expect, it } from 'vitest';
import { addGuestItem, guestSubtotal, type GuestItem } from './guestCart';

const item = (over: Partial<GuestItem> = {}): GuestItem => ({
  variantId: 'v1', quantity: 1, productId: 'p1', name: 'Ring', slug: 'ring', variantName: '22K',
  price: 1000, mrp: 1200, image: null, maxQuantity: 3, ...over,
});

describe('guest cart', () => {
  it('adds new items and increments existing ones, capped at max quantity', () => {
    let cart = addGuestItem([], item());
    expect(cart).toHaveLength(1);
    cart = addGuestItem(cart, item({ quantity: 5 }));
    expect(cart[0].quantity).toBe(3);
    cart = addGuestItem(cart, item({ variantId: 'v2', price: 500, quantity: 2 }));
    expect(cart).toHaveLength(2);
    expect(guestSubtotal(cart)).toBe(3 * 1000 + 2 * 500);
  });
});
