import crypto from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { getOrder } from '../orders/orders.service.js';

/** Inputs that make the simulated gateway decline, so the failure path can be demonstrated. */
export const DEMO_FAILING_UPI = 'fail@demo';
export const DEMO_FAILING_CARD = '4000000000000002';

export type DemoPaymentInput =
  | { orderId: string; method: 'UPI'; upiId: string }
  | { orderId: string; method: 'CARD'; card: { number: string; expiry: string; cvv: string; name: string } };

export function luhnValid(num: string) {
  let sum = 0;
  let double = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = Number(num[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return num.length >= 12 && sum % 10 === 0;
}

export function cardBrand(num: string) {
  if (/^4/.test(num)) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(num)) return 'MASTERCARD';
  if (/^(60|65|81|82|508)/.test(num)) return 'RUPAY';
  if (/^3[47]/.test(num)) return 'AMEX';
  return 'CARD';
}

function maskUpi(upi: string) {
  const [user, handle] = upi.split('@');
  return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}@${handle}`;
}

/**
 * Simulated payment gateway. Never stores full card numbers or CVVs — only brand + last 4.
 */
export async function processDemoPayment(userId: string, input: DemoPaymentInput) {
  const order = await prisma.order.findFirst({
    where: { userId, OR: [{ id: input.orderId }, { orderNumber: input.orderId.toUpperCase() }] },
  });
  if (!order) throw notFound('Order');
  if (order.paymentStatus === 'PAID') throw badRequest('This order has already been paid for', 'ALREADY_PAID');
  if (order.status !== 'PENDING') {
    throw badRequest(
      order.status === 'CANCELLED' ? 'This order was cancelled' : 'This order does not need an online payment',
      'NOT_PAYABLE',
    );
  }

  let instrument: string;
  let failureReason: string | null = null;
  if (input.method === 'UPI') {
    const upi = input.upiId.toLowerCase();
    instrument = `UPI ${maskUpi(upi)}`;
    if (upi === DEMO_FAILING_UPI) failureReason = 'Payment declined by your UPI app (demo failure)';
  } else {
    const num = input.card.number;
    if (!luhnValid(num)) throw badRequest('Enter a valid card number', 'INVALID_CARD');
    const [mm, yy] = input.card.expiry.split('/').map(Number);
    const expiryEnd = new Date(2000 + yy, mm, 1); // first day of the month after expiry
    if (expiryEnd <= new Date()) throw badRequest('This card has expired', 'CARD_EXPIRED');
    instrument = `${cardBrand(num)} •••• ${num.slice(-4)}`;
    if (num === DEMO_FAILING_CARD) failureReason = 'Card declined by the issuing bank (demo failure)';
  }

  const success = failureReason === null;
  const now = new Date();
  const payment = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: {
        orderId: order.id,
        method: input.method,
        status: success ? 'PAID' : 'FAILED',
        amount: order.total,
        provider: 'DEMO',
        transactionRef: `${success ? 'TXN' : 'FAIL'}-${crypto.randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`,
        instrument,
        failureReason,
        paidAt: success ? now : null,
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: success
        ? {
            paymentMethod: input.method,
            paymentStatus: 'PAID',
            status: 'CONFIRMED',
            statusHistory: {
              create: [
                { status: 'CONFIRMED', note: `Payment of ₹${order.total.toLocaleString('en-IN')} received via ${instrument}` },
              ],
            },
          }
        : { paymentMethod: input.method, paymentStatus: 'FAILED' },
    });
    return p;
  });

  return {
    success,
    payment: {
      id: payment.id,
      status: payment.status,
      amount: payment.amount,
      transactionRef: payment.transactionRef,
      instrument: payment.instrument,
      failureReason: payment.failureReason,
      paidAt: payment.paidAt,
    },
    order: await getOrder(userId, order.id),
  };
}
