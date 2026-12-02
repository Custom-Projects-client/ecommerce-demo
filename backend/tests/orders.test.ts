import { describe, expect, it } from 'vitest';
import { advanceOrders } from '../src/lib/order-progression.js';
import { addAddress, api, DEMO_EMAIL, DEMO_PASSWORD, newCustomer, prisma, stockedVariant } from './helpers.js';

async function stockOf(variantId: string) {
  return (await prisma.inventory.findUniqueOrThrow({ where: { variantId } })).quantity;
}

describe('Checkout and orders', () => {
  it('rejects checkout with an empty cart or a foreign address', async () => {
    const { agent } = await newCustomer();
    const address = await addAddress(agent);
    const empty = await agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'COD' });
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('EMPTY_CART');

    const other = await newCustomer();
    const v = await stockedVariant(1);
    await other.agent.post('/api/cart').send({ variantId: v.id });
    expect((await other.agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'COD' })).status).toBe(404);
    expect((await other.agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'BITCOIN' })).status).toBe(422);
  });

  it('places a COD order: saves items, decrements inventory, records payment, clears cart', async () => {
    const { agent, user } = await newCustomer();
    const address = await addAddress(agent);
    const v1 = await stockedVariant(3);
    const v2 = await stockedVariant(3, [v1.id]);
    const [s1, s2] = [await stockOf(v1.id), await stockOf(v2.id)];
    await agent.post('/api/cart').send({ variantId: v1.id, quantity: 2 });
    await agent.post('/api/cart').send({ variantId: v2.id, quantity: 1 });
    const cart = (await agent.get('/api/cart?shipping=EXPRESS')).body.cart;

    const res = await agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'COD', shippingMethod: 'EXPRESS', notes: 'Gift wrap please' });
    expect(res.status).toBe(201);
    const order = res.body.order;
    expect(order.orderNumber).toMatch(/^SWN-\d{6}-[A-Z0-9]{5}$/);
    expect(order.status).toBe('CONFIRMED');
    expect(order.paymentStatus).toBe('PENDING');
    expect(order.total).toBe(cart.totals.total);
    expect(order.shippingFee).toBe(249);
    expect(order.items).toHaveLength(2);
    expect(order.shippingAddress.city).toBe('Bengaluru');
    expect(order.history.map((h: { status: string }) => h.status)).toEqual(['PENDING', 'CONFIRMED']);

    expect(await stockOf(v1.id)).toBe(s1 - 2);
    expect(await stockOf(v2.id)).toBe(s2 - 1);
    expect((await agent.get('/api/cart')).body.cart.items).toHaveLength(0);

    const db = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payments: true } });
    expect(db.userId).toBe(user.id);
    expect(db.items.reduce((s, i) => s + i.lineTotal, 0)).toBe(db.subtotal);
    expect(db.payments).toHaveLength(1);
    expect(db.payments[0]).toMatchObject({ method: 'COD', status: 'PENDING', amount: db.total });
  });

  it('applies a coupon at checkout and counts its usage', async () => {
    const { agent } = await newCustomer();
    const address = await addAddress(agent);
    const v = await prisma.productVariant.findFirstOrThrow({ where: { price: { gt: 12000 }, inventory: { quantity: { gte: 1 } } } });
    await agent.post('/api/cart').send({ variantId: v.id });
    await agent.post('/api/cart/coupon').send({ code: 'FLAT1000' });
    const before = (await prisma.coupon.findUniqueOrThrow({ where: { code: 'FLAT1000' } })).usedCount;
    const res = await agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'COD' });
    expect(res.body.order).toMatchObject({ couponCode: 'FLAT1000', discount: 1000, total: v.price - 1000 });
    expect((await prisma.coupon.findUniqueOrThrow({ where: { code: 'FLAT1000' } })).usedCount).toBe(before + 1);
  });

  it('handles demo UPI failure, then a successful card retry', async () => {
    const { agent } = await newCustomer();
    const address = await addAddress(agent);
    const v = await stockedVariant(1);
    await agent.post('/api/cart').send({ variantId: v.id });
    const order = (await agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'UPI' })).body.order;
    expect(order).toMatchObject({ status: 'PENDING', paymentStatus: 'PENDING', canPay: true });

    const fail = await agent.post('/api/payments/demo').send({ orderId: order.id, method: 'UPI', upiId: 'fail@demo' });
    expect(fail.status).toBe(200);
    expect(fail.body.success).toBe(false);
    expect(fail.body.order).toMatchObject({ status: 'PENDING', paymentStatus: 'FAILED', canPay: true });

    const badUpi = await agent.post('/api/payments/demo').send({ orderId: order.id, method: 'UPI', upiId: 'no-at-sign' });
    expect(badUpi.status).toBe(422);
    const badCard = await agent
      .post('/api/payments/demo')
      .send({ orderId: order.id, method: 'CARD', card: { number: '4242 4242 4242 4241', expiry: '12/30', cvv: '123', name: 'T C' } });
    expect(badCard.body.error.code).toBe('INVALID_CARD');
    const expired = await agent
      .post('/api/payments/demo')
      .send({ orderId: order.id, method: 'CARD', card: { number: '4242424242424242', expiry: '01/20', cvv: '123', name: 'T C' } });
    expect(expired.body.error.code).toBe('CARD_EXPIRED');

    const ok = await agent
      .post('/api/payments/demo')
      .send({ orderId: order.id, method: 'CARD', card: { number: '4242 4242 4242 4242', expiry: '12/30', cvv: '123', name: 'Test Customer' } });
    expect(ok.body.success).toBe(true);
    expect(ok.body.payment.instrument).toBe('VISA •••• 4242');
    expect(ok.body.order).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'PAID', paymentMethod: 'CARD', canPay: false });
    expect(ok.body.order.payments.map((p: { status: string }) => p.status)).toEqual(['FAILED', 'PAID']);

    const again = await agent.post('/api/payments/demo').send({ orderId: order.id, method: 'UPI', upiId: 'me@okbank' });
    expect(again.body.error.code).toBe('ALREADY_PAID');

    const stored = await prisma.payment.findMany({ where: { orderId: order.id } });
    expect(JSON.stringify(stored)).not.toContain('4242424242424242');
    expect(JSON.stringify(stored)).not.toContain('"123"');
  });

  it('cancels an order, restocks inventory and refunds a paid order', async () => {
    const { agent } = await newCustomer();
    const address = await addAddress(agent);
    const v = await stockedVariant(2);
    const start = await stockOf(v.id);
    await agent.post('/api/cart').send({ variantId: v.id, quantity: 2 });
    const order = (await agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'UPI' })).body.order;
    await agent.post('/api/payments/demo').send({ orderId: order.id, method: 'UPI', upiId: 'test@okicici' });
    expect(await stockOf(v.id)).toBe(start - 2);

    const cancel = await agent.post(`/api/orders/${order.orderNumber}/cancel`).send({ reason: 'Changed my mind' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.order).toMatchObject({ status: 'CANCELLED', paymentStatus: 'REFUNDED', canCancel: false });
    expect(cancel.body.order.history.at(-1).note).toMatch(/Refund of ₹/);
    expect(await stockOf(v.id)).toBe(start);
    expect((await agent.post(`/api/orders/${order.id}/cancel`).send({})).body.error.code).toBe('NOT_CANCELLABLE');
  });

  it('does not allow cancelling a delivered order', async () => {
    const login = await api().post('/api/auth/login').send({ identifier: DEMO_EMAIL, password: DEMO_PASSWORD });
    const auth = { Authorization: `Bearer ${login.body.token}` };
    const list = await api().get('/api/orders?status=DELIVERED').set(auth);
    expect(list.body.items.length).toBeGreaterThan(0);
    const res = await api().post(`/api/orders/${list.body.items[0].id}/cancel`).set(auth).send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOT_CANCELLABLE');
  });

  it("lists the customer's orders newest first and hides other customers' orders", async () => {
    const login = await api().post('/api/auth/login').send({ identifier: DEMO_EMAIL, password: DEMO_PASSWORD });
    const auth = { Authorization: `Bearer ${login.body.token}` };
    const list = await api().get('/api/orders').set(auth);
    expect(list.status).toBe(200);
    const dates = list.body.items.map((o: { placedAt: string }) => new Date(o.placedAt).getTime());
    expect(dates).toEqual([...dates].sort((a, b) => b - a));

    const detail = await api().get(`/api/orders/${list.body.items[0].orderNumber}`).set(auth);
    expect(detail.body.order.tracking).toHaveLength(6);

    const stranger = await newCustomer();
    expect((await stranger.agent.get(`/api/orders/${list.body.items[0].id}`)).status).toBe(404);
  });

  it('prevents overselling when stock runs out between cart and checkout', async () => {
    const { agent } = await newCustomer();
    const address = await addAddress(agent);
    const v = await stockedVariant(2);
    await agent.post('/api/cart').send({ variantId: v.id, quantity: 2 });
    await prisma.inventory.update({ where: { variantId: v.id }, data: { quantity: 1 } });
    const res = await agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'COD' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CART_ISSUES');
    expect(await stockOf(v.id)).toBe(1);
    await prisma.inventory.update({ where: { variantId: v.id }, data: { quantity: v.inventory!.quantity } });
  });

  it('demo fulfilment advances recent orders step by step to Delivered', async () => {
    const { agent } = await newCustomer();
    const address = await addAddress(agent);
    const v = await stockedVariant(1);
    await agent.post('/api/cart').send({ variantId: v.id });
    const order = (await agent.post('/api/orders').send({ addressId: address.id, paymentMethod: 'COD' })).body.order;

    const later = (mins: number) => new Date(Date.now() + mins * 60_000);
    for (const [i, expected] of ['PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].entries()) {
      await advanceOrders(2, later(3 * (i + 1)));
      expect((await agent.get(`/api/orders/${order.id}`)).body.order.status).toBe(expected);
    }
    const final = (await agent.get(`/api/orders/${order.id}`)).body.order;
    expect(final.paymentStatus).toBe('PAID'); // COD collected on delivery
    expect(final.tracking.every((s: { done: boolean }) => s.done)).toBe(true);
  });
});

describe('Database integrity', () => {
  it('has no orphaned rows and the seeded minimums', async () => {
    const orphans = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT (
        (SELECT count(*) FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL) +
        (SELECT count(*) FROM payments p LEFT JOIN orders o ON o.id = p.order_id WHERE o.id IS NULL) +
        (SELECT count(*) FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id WHERE i.id IS NULL) +
        (SELECT count(*) FROM products p WHERE NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id)) +
        (SELECT count(*) FROM products p WHERE NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id))
      ) AS n`;
    expect(Number(orphans[0].n)).toBe(0);

    const [customers, cats, brands, products, orders, reviews, coupons, banners] = await Promise.all([
      prisma.user.count({ where: { email: { endsWith: '@example.com', not: { startsWith: 'test.' } } } }),
      prisma.category.count(), prisma.brand.count(), prisma.product.count(), prisma.order.count(),
      prisma.review.count(), prisma.coupon.count(), prisma.banner.count(),
    ]);
    expect(customers).toBeGreaterThanOrEqual(30);
    expect([cats, brands, products]).toEqual([15, 10, 100]);
    expect(orders).toBeGreaterThanOrEqual(50);
    expect(reviews).toBeGreaterThanOrEqual(30);
    expect(coupons).toBe(10);
    expect(banners).toBeGreaterThanOrEqual(5);

    const statuses = await prisma.order.groupBy({ by: ['status'], _count: true });
    expect(statuses.map((s) => s.status).sort()).toEqual(
      ['CANCELLED', 'CONFIRMED', 'DELIVERED', 'OUT_FOR_DELIVERY', 'PENDING', 'PROCESSING', 'SHIPPED'].sort(),
    );
  });

  it('keeps each product price equal to its cheapest variant', async () => {
    const mismatches = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM products p
      WHERE p.price <> (SELECT min(v.price) FROM product_variants v WHERE v.product_id = p.id)`;
    expect(Number(mismatches[0].n)).toBe(0);
  });
});
