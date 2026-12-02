import crypto from 'node:crypto';
import { Prisma, type OrderStatus, type PaymentMethod, type ShippingMethod } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError, badRequest, notFound } from '../../lib/errors.js';
import { addBusinessDays, SHIPPING_OPTIONS } from '../../lib/pricing.js';
import { cartSnapshot } from '../cart/cart.service.js';

export const TRACKING_STEPS: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
export const CANCELLABLE: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING'];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export function generateOrderNumber(date = new Date()) {
  const ymd = date.toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomInt(0, 36 ** 5).toString(36).toUpperCase().padStart(5, '0');
  return `SWN-${ymd}-${rand}`;
}

const orderInclude = {
  items: { orderBy: { createdAt: 'asc' } },
  payments: { orderBy: { createdAt: 'asc' } },
  statusHistory: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export function serializeOrder(o: FullOrder) {
  const reached = new Map(o.statusHistory.map((h) => [h.status, h]));
  const currentIndex = TRACKING_STEPS.indexOf(o.status);
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    statusLabel: STATUS_LABELS[o.status],
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    shippingMethod: o.shippingMethod,
    shippingMethodLabel: SHIPPING_OPTIONS[o.shippingMethod].label,
    subtotal: o.subtotal,
    discount: o.discount,
    shippingFee: o.shippingFee,
    taxAmount: o.taxAmount,
    total: o.total,
    couponCode: o.couponCode,
    shippingAddress: o.shippingAddress,
    notes: o.notes,
    placedAt: o.placedAt,
    estimatedDelivery: o.estimatedDelivery,
    deliveredAt: o.deliveredAt,
    cancelledAt: o.cancelledAt,
    canCancel: CANCELLABLE.includes(o.status),
    canPay: o.status === 'PENDING' && o.paymentMethod !== 'COD' && o.paymentStatus !== 'PAID',
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      variantId: i.variantId,
      productName: i.productName,
      variantName: i.variantName,
      sku: i.sku,
      imageUrl: i.imageUrl,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    })),
    payments: o.payments.map((p) => ({
      id: p.id,
      method: p.method,
      status: p.status,
      amount: p.amount,
      transactionRef: p.transactionRef,
      instrument: p.instrument,
      failureReason: p.failureReason,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
    history: o.statusHistory.map((h) => ({ status: h.status, label: STATUS_LABELS[h.status], note: h.note, at: h.createdAt })),
    tracking: TRACKING_STEPS.map((step, i) => ({
      status: step,
      label: STATUS_LABELS[step],
      done: o.status !== 'CANCELLED' ? i <= currentIndex : reached.has(step),
      current: o.status === step,
      at: reached.get(step)?.createdAt ?? null,
    })),
  };
}

export interface CreateOrderInput {
  addressId: string;
  shippingMethod: ShippingMethod;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  const cart = await cartSnapshot(userId, input.shippingMethod);
  if (cart.items.length === 0) throw badRequest('Your bag is empty', 'EMPTY_CART');
  if (cart.hasIssues) {
    throw badRequest('Some items in your bag are out of stock. Please review your bag.', 'CART_ISSUES');
  }
  if (cart.coupon && !cart.coupon.valid) {
    throw badRequest(cart.coupon.message ?? 'The applied coupon is no longer valid', 'INVALID_COUPON');
  }
  const address = await prisma.address.findFirst({ where: { id: input.addressId, userId } });
  if (!address) throw notFound('Delivery address');

  const now = new Date();
  const isCod = input.paymentMethod === 'COD';
  const { totals } = cart;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const order = await prisma.$transaction(async (tx) => {
        for (const item of cart.items) {
          const updated = await tx.inventory.updateMany({
            where: { variantId: item.variantId, quantity: { gte: item.quantity } },
            data: { quantity: { decrement: item.quantity } },
          });
          if (updated.count === 0) {
            throw badRequest(`${item.product.name} just went out of stock. Please review your bag.`, 'INSUFFICIENT_STOCK');
          }
          await tx.product.update({ where: { id: item.product.id }, data: { soldCount: { increment: item.quantity } } });
        }

        let couponId: string | null = null;
        if (cart.coupon) {
          const coupon = await tx.coupon.findUniqueOrThrow({ where: { code: cart.coupon.code } });
          const claimed = await tx.coupon.updateMany({
            where: {
              id: coupon.id,
              OR: [{ usageLimit: null }, { usedCount: { lt: coupon.usageLimit ?? 0 } }],
            },
            data: { usedCount: { increment: 1 } },
          });
          if (claimed.count === 0) throw badRequest('This coupon has reached its usage limit', 'INVALID_COUPON');
          couponId = coupon.id;
        }

        const history: Prisma.OrderStatusHistoryCreateWithoutOrderInput[] = [
          { status: 'PENDING', note: isCod ? 'Order placed' : 'Order placed — awaiting payment', createdAt: now },
        ];
        if (isCod) {
          history.push({
            status: 'CONFIRMED',
            note: `Order confirmed. Please keep ₹${totals.total.toLocaleString('en-IN')} ready for Cash on Delivery.`,
            createdAt: new Date(now.getTime() + 1000),
          });
        }

        const created = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(now),
            userId,
            addressId: address.id,
            couponId,
            couponCode: cart.coupon?.code ?? null,
            status: isCod ? 'CONFIRMED' : 'PENDING',
            paymentMethod: input.paymentMethod,
            paymentStatus: 'PENDING',
            shippingMethod: input.shippingMethod,
            subtotal: totals.subtotal,
            discount: totals.discount,
            shippingFee: totals.shippingFee,
            taxAmount: totals.taxAmount,
            total: totals.total,
            notes: input.notes || null,
            placedAt: now,
            estimatedDelivery: addBusinessDays(now, SHIPPING_OPTIONS[input.shippingMethod].days),
            shippingAddress: {
              fullName: address.fullName,
              phone: address.phone,
              line1: address.line1,
              line2: address.line2,
              landmark: address.landmark,
              city: address.city,
              state: address.state,
              pincode: address.pincode,
              type: address.type,
            },
            items: {
              create: cart.items.map((i) => ({
                productId: i.product.id,
                variantId: i.variantId,
                productName: i.product.name,
                variantName: i.variantName,
                sku: i.sku,
                imageUrl: i.product.image?.url ?? '',
                unitPrice: i.unitPrice,
                quantity: i.quantity,
                lineTotal: i.lineTotal,
              })),
            },
            statusHistory: { create: history },
            payments: isCod
              ? {
                  create: {
                    method: 'COD',
                    status: 'PENDING',
                    amount: totals.total,
                    transactionRef: `COD-${crypto.randomUUID().slice(0, 13).toUpperCase()}`,
                    instrument: 'Cash on Delivery',
                  },
                }
              : undefined,
          },
          include: orderInclude,
        });

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
        return created;
      });
      return serializeOrder(order);
    } catch (err) {
      // Retry only on an order-number collision; anything else is a real failure.
      const collision =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002' &&
        String(err.meta?.target ?? '').includes('order_number');
      if (!collision) throw err;
    }
  }
  throw new AppError(500, 'Could not generate an order number. Please try again.');
}

export async function listOrders(userId: string, page: number, limit: number, status?: OrderStatus) {
  const where: Prisma.OrderWhereInput = { userId, ...(status ? { status } : {}) };
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: { items: { orderBy: { createdAt: 'asc' } } },
      orderBy: [{ placedAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return {
    items: rows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      statusLabel: STATUS_LABELS[o.status],
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      total: o.total,
      itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
      placedAt: o.placedAt,
      estimatedDelivery: o.estimatedDelivery,
      deliveredAt: o.deliveredAt,
      previewItems: o.items.slice(0, 3).map((i) => ({ productName: i.productName, imageUrl: i.imageUrl, quantity: i.quantity })),
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getOrder(userId: string, idOrNumber: string) {
  const order = await prisma.order.findFirst({
    where: { userId, OR: [{ id: idOrNumber }, { orderNumber: idOrNumber.toUpperCase() }] },
    include: orderInclude,
  });
  if (!order) throw notFound('Order');
  return serializeOrder(order);
}

export async function cancelOrder(userId: string, idOrNumber: string, reason?: string) {
  const order = await prisma.order.findFirst({
    where: { userId, OR: [{ id: idOrNumber }, { orderNumber: idOrNumber.toUpperCase() }] },
    include: { items: true },
  });
  if (!order) throw notFound('Order');
  if (!CANCELLABLE.includes(order.status)) {
    throw badRequest(
      order.status === 'CANCELLED'
        ? 'This order is already cancelled'
        : `Orders that are ${STATUS_LABELS[order.status].toLowerCase()} can no longer be cancelled`,
      'NOT_CANCELLABLE',
    );
  }
  const wasPaid = order.paymentStatus === 'PAID';
  const updated = await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      if (item.variantId) {
        await tx.inventory.updateMany({ where: { variantId: item.variantId }, data: { quantity: { increment: item.quantity } } });
      }
      if (item.productId) {
        await tx.product.update({ where: { id: item.productId }, data: { soldCount: { decrement: item.quantity } } });
      }
    }
    if (order.couponId) {
      await tx.coupon.updateMany({ where: { id: order.couponId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
    }
    if (wasPaid) await tx.payment.updateMany({ where: { orderId: order.id, status: 'PAID' }, data: { status: 'REFUNDED' } });
    await tx.payment.updateMany({ where: { orderId: order.id, status: 'PENDING' }, data: { status: 'FAILED', failureReason: 'Order cancelled' } });
    return tx.order.update({
      where: { id: order.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        paymentStatus: wasPaid ? 'REFUNDED' : order.paymentStatus === 'PENDING' ? 'FAILED' : order.paymentStatus,
        statusHistory: {
          create: {
            status: 'CANCELLED',
            note: [
              'Cancelled by you',
              reason ? `Reason: ${reason}` : null,
              wasPaid ? `Refund of ₹${order.total.toLocaleString('en-IN')} initiated to the original payment method` : null,
            ]
              .filter(Boolean)
              .join('. '),
          },
        },
      },
      include: orderInclude,
    });
  });
  return serializeOrder(updated);
}
