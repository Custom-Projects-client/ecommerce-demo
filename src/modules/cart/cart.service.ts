import type { Prisma, ShippingMethod } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { computeTotals, evaluateCoupon, SHIPPING_OPTIONS, shippingFee } from '../../lib/pricing.js';

export const MAX_QTY_PER_LINE = 10;

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      variant: {
        include: {
          inventory: true,
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              metal: true,
              isActive: true,
              images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true, alt: true } },
              brand: { select: { name: true } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

async function getOrCreateCart(userId: string) {
  return prisma.cart.upsert({ where: { userId }, update: {}, create: { userId }, include: cartInclude });
}

/** Loads the cart with live prices, stock checks, coupon evaluation and totals. */
export async function cartSnapshot(userId: string, method: ShippingMethod = 'STANDARD') {
  const cart = await getOrCreateCart(userId);

  const items = cart.items.map((i) => {
    const stock = i.variant.inventory?.quantity ?? 0;
    const available = i.variant.product.isActive && stock > 0;
    return {
      id: i.id,
      variantId: i.variantId,
      quantity: i.quantity,
      unitPrice: i.variant.price,
      mrp: i.variant.mrp,
      lineTotal: i.variant.price * i.quantity,
      variantName: i.variant.name,
      sku: i.variant.sku,
      stock,
      maxQuantity: Math.min(MAX_QTY_PER_LINE, stock),
      issue: !available ? 'OUT_OF_STOCK' : i.quantity > stock ? 'INSUFFICIENT_STOCK' : null,
      product: {
        id: i.variant.product.id,
        name: i.variant.product.name,
        slug: i.variant.product.slug,
        metal: i.variant.product.metal,
        brand: i.variant.product.brand.name,
        image: i.variant.product.images[0] ?? null,
      },
    };
  });

  const lines = items.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity }));
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  let coupon: { code: string; description: string; discount: number; valid: boolean; message: string | null } | null =
    null;
  if (cart.couponCode) {
    const row = await prisma.coupon.findUnique({ where: { code: cart.couponCode } });
    const check = evaluateCoupon(row, subtotal);
    coupon = {
      code: cart.couponCode,
      description: row?.description ?? '',
      discount: check.ok ? check.discount : 0,
      valid: check.ok,
      message: check.ok ? null : check.reason,
    };
  }

  const totals = computeTotals(lines, coupon?.discount ?? 0, method);
  const savings = items.reduce((s, i) => s + (i.mrp - i.unitPrice) * i.quantity, 0) + totals.discount;

  return {
    id: cart.id,
    items,
    coupon,
    shippingMethod: method,
    shippingOptions: (Object.keys(SHIPPING_OPTIONS) as ShippingMethod[]).map((key) => ({
      method: key,
      ...SHIPPING_OPTIONS[key],
      fee: shippingFee(key, Math.max(0, subtotal - totals.discount)),
    })),
    totals: { ...totals, savings },
    hasIssues: items.some((i) => i.issue !== null),
  };
}

async function variantWithStock(variantId: string) {
  const v = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { inventory: true, product: { select: { isActive: true, name: true } } },
  });
  if (!v || !v.product.isActive) throw notFound('Product variant');
  return v;
}

function assertQty(requested: number, stock: number, name: string) {
  if (stock <= 0) throw badRequest(`${name} is currently out of stock`, 'OUT_OF_STOCK');
  if (requested > stock) {
    throw badRequest(`Only ${stock} piece${stock === 1 ? '' : 's'} of ${name} left in stock`, 'INSUFFICIENT_STOCK');
  }
  if (requested > MAX_QTY_PER_LINE) {
    throw badRequest(`You can add up to ${MAX_QTY_PER_LINE} of an item per order`, 'MAX_QUANTITY');
  }
}

async function resolveVariantId(input: { variantId?: string; productId?: string }) {
  if (input.variantId) return input.variantId;
  const v = await prisma.productVariant.findFirst({
    where: { productId: input.productId, product: { isActive: true } },
    orderBy: [{ isDefault: 'desc' }, { price: 'asc' }],
    select: { id: true },
  });
  if (!v) throw notFound('Product');
  return v.id;
}

export async function addItem(userId: string, input: { variantId?: string; productId?: string; quantity: number }) {
  const variantId = await resolveVariantId(input);
  const cart = await getOrCreateCart(userId);
  const variant = await variantWithStock(variantId);
  const existing = cart.items.find((i) => i.variantId === variantId);
  const newQty = (existing?.quantity ?? 0) + input.quantity;
  assertQty(newQty, variant.inventory?.quantity ?? 0, variant.product.name);
  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    update: { quantity: newQty },
    create: { cartId: cart.id, variantId, quantity: newQty },
  });
  return cartSnapshot(userId);
}

async function ownItem(userId: string, itemId: string) {
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, cart: { userId } } });
  if (!item) throw notFound('Cart item');
  return item;
}

export async function updateItem(userId: string, itemId: string, quantity: number) {
  const item = await ownItem(userId, itemId);
  const variant = await variantWithStock(item.variantId);
  assertQty(quantity, variant.inventory?.quantity ?? 0, variant.product.name);
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return cartSnapshot(userId);
}

export async function removeItem(userId: string, itemId: string) {
  const item = await ownItem(userId, itemId);
  await prisma.cartItem.delete({ where: { id: item.id } });
  return cartSnapshot(userId);
}

export async function clearCart(userId: string) {
  const cart = await getOrCreateCart(userId);
  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
    prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } }),
  ]);
  return cartSnapshot(userId);
}

/** Merges a guest (browser) cart into the saved cart after login, capping at available stock. */
export async function mergeItems(userId: string, items: { variantId: string; quantity: number }[]) {
  const cart = await getOrCreateCart(userId);
  for (const it of items) {
    const v = await prisma.productVariant.findUnique({
      where: { id: it.variantId },
      include: { inventory: true, product: { select: { isActive: true } } },
    });
    if (!v || !v.product.isActive) continue;
    const stock = Math.min(v.inventory?.quantity ?? 0, MAX_QTY_PER_LINE);
    if (stock <= 0) continue;
    const existing = cart.items.find((i) => i.variantId === it.variantId);
    const qty = Math.min(stock, (existing?.quantity ?? 0) + it.quantity);
    await prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: it.variantId } },
      update: { quantity: qty },
      create: { cartId: cart.id, variantId: it.variantId, quantity: qty },
    });
  }
  return cartSnapshot(userId);
}

export async function applyCoupon(userId: string, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  const snapshot = await cartSnapshot(userId);
  if (snapshot.items.length === 0) throw badRequest('Add items to your bag before applying a coupon', 'EMPTY_CART');
  const coupon = await prisma.coupon.findUnique({ where: { code } });
  const check = evaluateCoupon(coupon, snapshot.totals.subtotal);
  if (!check.ok) throw badRequest(check.reason, 'INVALID_COUPON');
  await prisma.cart.update({ where: { userId }, data: { couponCode: code } });
  return cartSnapshot(userId);
}

export async function removeCoupon(userId: string) {
  await prisma.cart.update({ where: { userId }, data: { couponCode: null } });
  return cartSnapshot(userId);
}
