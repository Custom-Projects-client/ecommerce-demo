import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, userId } from '../../middleware/auth.js';
import { valid, validate } from '../../middleware/validate.js';
import * as orders from './orders.service.js';

const createSchema = z.object({
  addressId: z.string().min(1, 'Choose a delivery address'),
  shippingMethod: z.enum(['STANDARD', 'EXPRESS']).default('STANDARD'),
  paymentMethod: z.enum(['COD', 'UPI', 'CARD'], { errorMap: () => ({ message: 'Choose a payment method' }) }),
  notes: z.string().trim().max(300).optional(),
});

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']).optional(),
});

const idParam = z.object({ id: z.string().min(1) });
const cancelSchema = z.object({ reason: z.string().trim().max(200).optional() });

export const orderRoutes = Router()
  .use(requireAuth)
  .post('/', validate(createSchema), async (req: Request, res: Response) => {
    res.status(201).json({ order: await orders.createOrder(userId(req), valid(req, 'body', createSchema)) });
  })
  .get('/', validate(listSchema, 'query'), async (req, res) => {
    const { page, limit, status } = valid(req, 'query', listSchema);
    res.json(await orders.listOrders(userId(req), page, limit, status));
  })
  .get('/:id', validate(idParam, 'params'), async (req, res) => {
    res.json({ order: await orders.getOrder(userId(req), valid(req, 'params', idParam).id) });
  })
  .post('/:id/cancel', validate(idParam, 'params'), validate(cancelSchema), async (req, res) => {
    const { id } = valid(req, 'params', idParam);
    res.json({ order: await orders.cancelOrder(userId(req), id, valid(req, 'body', cancelSchema).reason) });
  });
