import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, userId } from '../../middleware/auth.js';
import { valid, validate } from '../../middleware/validate.js';
import * as cart from './cart.service.js';

const qty = z.coerce.number().int().min(1, 'Quantity must be at least 1').max(cart.MAX_QTY_PER_LINE);

const addSchema = z
  .object({ variantId: z.string().min(1).optional(), productId: z.string().min(1).optional(), quantity: qty.default(1) })
  .refine((v) => v.variantId || v.productId, { message: 'variantId or productId is required', path: ['variantId'] });
const updateSchema = z.object({ quantity: qty });
const idParam = z.object({ id: z.string().min(1) });
const getSchema = z.object({ shipping: z.enum(['STANDARD', 'EXPRESS']).default('STANDARD') });
const mergeSchema = z.object({
  items: z.array(z.object({ variantId: z.string().min(1), quantity: qty })).max(50),
});
const couponSchema = z.object({ code: z.string().trim().min(1, 'Enter a coupon code').max(30) });

export const cartRoutes = Router()
  .use(requireAuth)
  .get('/', validate(getSchema, 'query'), async (req: Request, res: Response) => {
    res.json({ cart: await cart.cartSnapshot(userId(req), valid(req, 'query', getSchema).shipping) });
  })
  .post('/', validate(addSchema), async (req, res) => {
    res.status(201).json({ cart: await cart.addItem(userId(req), valid(req, 'body', addSchema)) });
  })
  .post('/merge', validate(mergeSchema), async (req, res) => {
    res.json({ cart: await cart.mergeItems(userId(req), valid(req, 'body', mergeSchema).items) });
  })
  .post('/coupon', validate(couponSchema), async (req, res) => {
    res.json({ cart: await cart.applyCoupon(userId(req), valid(req, 'body', couponSchema).code) });
  })
  .delete('/coupon', async (req, res) => {
    res.json({ cart: await cart.removeCoupon(userId(req)) });
  })
  .put('/:id', validate(idParam, 'params'), validate(updateSchema), async (req, res) => {
    const { id } = valid(req, 'params', idParam);
    res.json({ cart: await cart.updateItem(userId(req), id, valid(req, 'body', updateSchema).quantity) });
  })
  .delete('/:id', validate(idParam, 'params'), async (req, res) => {
    res.json({ cart: await cart.removeItem(userId(req), valid(req, 'params', idParam).id) });
  })
  .delete('/', async (req, res) => {
    res.json({ cart: await cart.clearCart(userId(req)) });
  });
