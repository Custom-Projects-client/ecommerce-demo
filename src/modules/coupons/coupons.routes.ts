import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { evaluateCoupon } from '../../lib/pricing.js';
import { optionalAuth } from '../../middleware/auth.js';
import { valid, validate } from '../../middleware/validate.js';
import { cartSnapshot } from '../cart/cart.service.js';

const validateSchema = z.object({
  code: z.string().trim().min(1, 'Enter a coupon code').max(30).transform((c) => c.toUpperCase()),
  /** Order subtotal to check against; defaults to the logged-in customer's cart subtotal. */
  subtotal: z.coerce.number().int().min(0).optional(),
});

function publicCoupon(c: {
  code: string;
  description: string;
  discountType: string;
  value: number;
  minOrderValue: number;
  maxDiscount: number | null;
  expiresAt: Date;
}) {
  return {
    code: c.code,
    description: c.description,
    discountType: c.discountType,
    value: c.value,
    minOrderValue: c.minOrderValue,
    maxDiscount: c.maxDiscount,
    expiresAt: c.expiresAt,
  };
}

export const couponRoutes = Router()
  /** Currently usable offers, shown in the bag as "available coupons". */
  .get('/', async (_req: Request, res: Response) => {
    const now = new Date();
    const rows = await prisma.coupon.findMany({
      where: { isActive: true, startsAt: { lte: now }, expiresAt: { gte: now } },
      orderBy: { minOrderValue: 'asc' },
    });
    res.json({
      items: rows.filter((c) => c.usageLimit === null || c.usedCount < c.usageLimit).map(publicCoupon),
    });
  })
  .post('/validate', optionalAuth, validate(validateSchema), async (req, res) => {
    const { code, subtotal } = valid(req, 'body', validateSchema);
    let amount = subtotal;
    if (amount === undefined) {
      amount = req.userId ? (await cartSnapshot(req.userId)).totals.subtotal : 0;
    }
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    const check = evaluateCoupon(coupon, amount);
    res.json(
      check.ok
        ? { valid: true, code, discount: check.discount, subtotal: amount, coupon: publicCoupon(coupon!) }
        : { valid: false, code, discount: 0, subtotal: amount, message: check.reason },
    );
  });
