import { describe, expect, it } from 'vitest';
import { api, newCustomer, prisma, stockedVariant } from './helpers.js';

describe('Cart', () => {
  it('requires login', async () => {
    expect((await api().get('/api/cart')).status).toBe(401);
    expect((await api().post('/api/cart').send({ productId: 'x' })).status).toBe(401);
  });

  it('adds, increments, updates and removes items with correct totals', async () => {
    const { agent } = await newCustomer();
    const v = await stockedVariant(4);

    const added = await agent.post('/api/cart').send({ variantId: v.id, quantity: 1 });
    expect(added.status).toBe(201);
    expect(added.body.cart.items).toHaveLength(1);

    const again = await agent.post('/api/cart').send({ variantId: v.id, quantity: 2 });
    const item = again.body.cart.items[0];
    expect(item.quantity).toBe(3);
    expect(again.body.cart.totals.subtotal).toBe(v.price * 3);

    const updated = await agent.put(`/api/cart/${item.id}`).send({ quantity: 2 });
    expect(updated.body.cart.totals.subtotal).toBe(v.price * 2);
    const t = updated.body.cart.totals;
    expect(t.total).toBe(t.subtotal - t.discount + t.shippingFee);
    expect(t.taxAmount).toBe(Math.round(((t.subtotal - t.discount) * 0.03) / 1.03));

    const removed = await agent.delete(`/api/cart/${item.id}`);
    expect(removed.body.cart.items).toHaveLength(0);
    expect(removed.body.cart.totals.total).toBe(0);
  });

  it('adds a product by productId using its default variant', async () => {
    const { agent } = await newCustomer();
    const product = await prisma.product.findFirstOrThrow({
      where: { variants: { some: { isDefault: true, inventory: { quantity: { gt: 0 } } } } },
      include: { variants: { where: { isDefault: true } } },
    });
    const res = await agent.post('/api/cart').send({ productId: product.id });
    expect(res.status).toBe(201);
    expect(res.body.cart.items[0].variantId).toBe(product.variants[0].id);
  });

  it('enforces stock and per-line quantity limits', async () => {
    const { agent } = await newCustomer();
    const out = await prisma.productVariant.findFirstOrThrow({ where: { inventory: { quantity: 0 } } });
    const oos = await agent.post('/api/cart').send({ variantId: out.id });
    expect(oos.status).toBe(400);
    expect(oos.body.error.code).toBe('OUT_OF_STOCK');

    const low = await prisma.productVariant.findFirstOrThrow({ where: { inventory: { quantity: { gte: 1, lte: 3 } } }, include: { inventory: true } });
    const tooMany = await agent.post('/api/cart').send({ variantId: low.id, quantity: low.inventory!.quantity + 1 });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.code).toBe('INSUFFICIENT_STOCK');

    expect((await agent.post('/api/cart').send({ variantId: low.id, quantity: 11 })).status).toBe(422);
  });

  it("cannot touch another customer's cart items", async () => {
    const a = await newCustomer();
    const b = await newCustomer();
    const v = await stockedVariant(2);
    const res = await a.agent.post('/api/cart').send({ variantId: v.id });
    const itemId = res.body.cart.items[0].id;
    expect((await b.agent.put(`/api/cart/${itemId}`).send({ quantity: 1 })).status).toBe(404);
    expect((await b.agent.delete(`/api/cart/${itemId}`)).status).toBe(404);
  });

  it('applies valid coupons and rejects invalid, expired and under-minimum ones', async () => {
    const { agent } = await newCustomer();
    const cheap = await prisma.productVariant.findFirstOrThrow({
      where: { price: { lt: 4000 }, inventory: { quantity: { gte: 1 } } },
      orderBy: { price: 'asc' },
    });
    await agent.post('/api/cart').send({ variantId: cheap.id });

    const under = await agent.post('/api/cart/coupon').send({ code: 'WELCOME10' });
    expect(under.status).toBe(400);
    expect(under.body.error.message).toMatch(/more to use this coupon/);
    expect((await agent.post('/api/cart/coupon').send({ code: 'NOPE' })).status).toBe(400);
    const expired = await prisma.coupon.findFirstOrThrow({ where: { code: { startsWith: 'DIWALI' } } });
    expect((await agent.post('/api/cart/coupon').send({ code: expired.code })).body.error.message).toMatch(/expired/);
    expect((await agent.post('/api/cart/coupon').send({ code: 'GOLDRUSH8' })).body.error.message).toMatch(/usage limit/);

    const ok = await agent.post('/api/cart/coupon').send({ code: 'ship99' });
    expect(ok.status).toBe(200);
    expect(ok.body.cart.coupon).toMatchObject({ code: 'SHIP99', discount: 99, valid: true });
    expect(ok.body.cart.totals.discount).toBe(99);

    const validate = await agent.post('/api/coupons/validate').send({ code: 'SHIP99' });
    expect(validate.body).toMatchObject({ valid: true, discount: 99 });
    const explicit = await api().post('/api/coupons/validate').send({ code: 'FESTIVE15', subtotal: 100000 });
    expect(explicit.body).toMatchObject({ valid: true, discount: 7500 });

    const removed = await agent.delete('/api/cart/coupon');
    expect(removed.body.cart.coupon).toBeNull();
  });

  it('calculates free standard shipping above ₹5,000 and express shipping', async () => {
    const { agent } = await newCustomer();
    const pricey = await prisma.productVariant.findFirstOrThrow({ where: { price: { gt: 6000 }, inventory: { quantity: { gte: 1 } } } });
    await agent.post('/api/cart').send({ variantId: pricey.id });
    expect((await agent.get('/api/cart')).body.cart.totals.shippingFee).toBe(0);
    expect((await agent.get('/api/cart?shipping=EXPRESS')).body.cart.totals.shippingFee).toBe(249);
  });

  it('merges a guest cart after login, capped at stock', async () => {
    const { agent } = await newCustomer();
    const v = await stockedVariant(2);
    const res = await agent.post('/api/cart/merge').send({ items: [{ variantId: v.id, quantity: 10 }, { variantId: 'missing', quantity: 1 }] });
    expect(res.status).toBe(200);
    expect(res.body.cart.items).toHaveLength(1);
    expect(res.body.cart.items[0].quantity).toBe(Math.min(10, v.inventory!.quantity));
  });

  it('persists the cart in the database', async () => {
    const { agent, user } = await newCustomer();
    const v = await stockedVariant(1);
    await agent.post('/api/cart').send({ variantId: v.id });
    const row = await prisma.cart.findUniqueOrThrow({ where: { userId: user.id }, include: { items: true } });
    expect(row.items.map((i) => i.variantId)).toEqual([v.id]);
  });
});

describe('Wishlist', () => {
  it('adds, removes and moves items to the cart', async () => {
    const { agent } = await newCustomer();
    const v = await stockedVariant(2);
    const added = await agent.post('/api/wishlist').send({ productId: v.productId });
    expect(added.status).toBe(201);
    expect(added.body.wishlist.productIds).toEqual([v.productId]);
    // idempotent
    expect((await agent.post('/api/wishlist').send({ productId: v.productId })).body.wishlist.items).toHaveLength(1);

    const moved = await agent.post(`/api/wishlist/${v.productId}/move-to-cart`).send({ variantId: v.id });
    expect(moved.status).toBe(200);
    expect(moved.body.wishlist.items).toHaveLength(0);
    expect(moved.body.cart.items.map((i: { variantId: string }) => i.variantId)).toContain(v.id);

    await agent.post('/api/wishlist').send({ productId: v.productId });
    const removed = await agent.delete(`/api/wishlist/${v.productId}`);
    expect(removed.body.wishlist.items).toHaveLength(0);
    expect((await agent.delete(`/api/wishlist/${v.productId}`)).status).toBe(404);
    expect((await agent.post('/api/wishlist').send({ productId: 'nope' })).status).toBe(404);
  });
});

describe('Customer profile and addresses', () => {
  it('reads and updates the profile', async () => {
    const { agent } = await newCustomer();
    const profile = await agent.get('/api/customers/profile');
    expect(profile.body.stats).toEqual({ orderCount: 0, wishlistCount: 0, addressCount: 0 });

    const upd = await agent.put('/api/customers/profile').send({ firstName: 'Lata', lastName: 'Mangesh', phone: '8888812345', dateOfBirth: '1990-05-17' });
    expect(upd.status).toBe(200);
    expect(upd.body.user).toMatchObject({ firstName: 'Lata', phone: '8888812345', dateOfBirth: '1990-05-17' });

    const clash = await agent.put('/api/customers/profile').send({ firstName: 'L', lastName: 'M', phone: '9000010001' });
    expect(clash.status).toBe(409);
  });

  it('changes the password after checking the current one', async () => {
    const { agent, email } = await newCustomer();
    expect((await agent.put('/api/customers/password').send({ currentPassword: 'wrong', newPassword: 'Newpass123' })).status).toBe(400);
    expect((await agent.put('/api/customers/password').send({ currentPassword: 'Password123', newPassword: 'Newpass123' })).status).toBe(200);
    expect((await api().post('/api/auth/login').send({ identifier: email, password: 'Newpass123' })).status).toBe(200);
  });

  it('manages addresses with a single default', async () => {
    const { agent } = await newCustomer();
    const base = { fullName: 'A B', phone: '9876501234', line1: '12 Park Street', city: 'Kolkata', state: 'West Bengal', pincode: '700016' };
    const first = await agent.post('/api/customers/addresses').send(base);
    expect(first.status).toBe(201);
    expect(first.body.items[0].isDefault).toBe(true); // first address becomes default

    const second = await agent.post('/api/customers/addresses').send({ ...base, line1: '44 Lake Road', type: 'WORK', isDefault: true });
    expect(second.body.items.filter((a: { isDefault: boolean }) => a.isDefault)).toHaveLength(1);
    expect(second.body.items[0].line1).toBe('44 Lake Road');

    const oldId = second.body.items[1].id;
    const def = await agent.post(`/api/customers/addresses/${oldId}/default`);
    expect(def.body.items[0].id).toBe(oldId);

    const edited = await agent.put(`/api/customers/addresses/${oldId}`).send({ ...base, line1: '12A Park Street', isDefault: true });
    expect(edited.body.items.find((a: { id: string }) => a.id === oldId).line1).toBe('12A Park Street');

    const del = await agent.delete(`/api/customers/addresses/${oldId}`);
    expect(del.body.items).toHaveLength(1);
    expect(del.body.items[0].isDefault).toBe(true); // default moves to the remaining address

    const invalid = await agent.post('/api/customers/addresses').send({ ...base, pincode: '12345', state: 'Atlantis' });
    expect(invalid.status).toBe(422);

    const other = await newCustomer();
    expect((await other.agent.delete(`/api/customers/addresses/${del.body.items[0].id}`)).status).toBe(404);
  });
});
