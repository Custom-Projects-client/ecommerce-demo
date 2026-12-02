import type { OrderStatus } from '@prisma/client';
import { prisma } from './prisma.js';

/**
 * Demo-only fulfilment simulator. The store has no admin side, so this moves recently placed
 * orders along one step at a time, letting customers see order tracking change.
 * Only orders placed in the last 24 hours are touched, so seeded history stays as seeded.
 */
const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; note: (city: string) => string }>> = {
  CONFIRMED: { status: 'PROCESSING', note: () => 'Your jewellery is being quality-checked, hallmarked and packed' },
  PROCESSING: { status: 'SHIPPED', note: () => 'Shipped from the Swarnika fulfilment centre, Mumbai in tamper-proof insured packaging' },
  SHIPPED: { status: 'OUT_FOR_DELIVERY', note: (city) => `Out for delivery in ${city}. OTP verification needed at delivery.` },
  OUT_FOR_DELIVERY: { status: 'DELIVERED', note: () => 'Delivered and signed for. Thank you for shopping with Swarnika!' },
};

export async function advanceOrders(minutes: number, now = new Date()) {
  const cutoff = new Date(now.getTime() - minutes * 60_000);
  const recent = new Date(now.getTime() - 24 * 60 * 60_000);
  const candidates = await prisma.order.findMany({
    where: { status: { in: Object.keys(NEXT) as OrderStatus[] }, placedAt: { gte: recent } },
    include: { statusHistory: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  let advanced = 0;
  for (const order of candidates) {
    const last = order.statusHistory[0];
    if (!last || last.createdAt > cutoff) continue;
    const step = NEXT[order.status]!;
    const city = (order.shippingAddress as { city?: string } | null)?.city ?? 'your city';
    const delivered = step.status === 'DELIVERED';
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: step.status,
          deliveredAt: delivered ? now : undefined,
          // Cash on Delivery is collected at the doorstep.
          paymentStatus: delivered && order.paymentMethod === 'COD' ? 'PAID' : undefined,
          statusHistory: { create: { status: step.status, note: step.note(city), createdAt: now } },
        },
      });
      if (delivered && order.paymentMethod === 'COD') {
        await tx.payment.updateMany({ where: { orderId: order.id, status: 'PENDING' }, data: { status: 'PAID', paidAt: now } });
      }
    });
    advanced++;
  }
  return advanced;
}

export function startOrderProgression(minutes: number) {
  if (minutes <= 0) return () => {};
  const timer = setInterval(() => {
    advanceOrders(minutes).catch((err) => console.error('Order progression failed:', err));
  }, 30_000);
  timer.unref();
  console.log(`Demo order progression on: orders advance one step every ${minutes} minute(s)`);
  return () => clearInterval(timer);
}
