import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, userId } from '../../middleware/auth.js';
import { valid, validate } from '../../middleware/validate.js';
import { processDemoPayment } from './payments.service.js';

const digits = (v: string) => v.replace(/[\s-]/g, '');

const demoSchema = z.discriminatedUnion('method', [
  z.object({
    orderId: z.string().min(1),
    method: z.literal('UPI'),
    upiId: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/, 'Enter a valid UPI ID, e.g. name@okbank'),
  }),
  z.object({
    orderId: z.string().min(1),
    method: z.literal('CARD'),
    card: z.object({
      number: z.string().transform(digits).pipe(z.string().regex(/^\d{12,19}$/, 'Enter a valid card number')),
      expiry: z.string().trim().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY for the expiry date'),
      cvv: z.string().trim().regex(/^\d{3,4}$/, 'Enter the 3 or 4 digit CVV'),
      name: z.string().trim().min(2, 'Enter the name on the card').max(60),
    }),
  }),
]);

export const paymentRoutes = Router().post(
  '/demo',
  requireAuth,
  validate(demoSchema),
  async (req: Request, res: Response) => {
    const result = await processDemoPayment(userId(req), valid(req, 'body', demoSchema));
    // A declined payment is a valid outcome of the request, so it is still 200 with success:false.
    res.json(result);
  },
);
