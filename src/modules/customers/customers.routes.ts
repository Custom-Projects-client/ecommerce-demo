import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { conflict, notFound } from '../../lib/errors.js';
import { requireAuth, userId } from '../../middleware/auth.js';
import { valid, validate } from '../../middleware/validate.js';
import { passwordSchema, phoneSchema } from '../auth/auth.schema.js';
import { changePassword, publicUser } from '../auth/auth.service.js';

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
] as const;

const optionalText = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((v) => (v ? v : null));

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(50),
  lastName: z.string().trim().min(1, 'Last name is required').max(50),
  phone: phoneSchema,
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: passwordSchema,
});

const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the recipient name').max(80),
  phone: phoneSchema,
  line1: z.string().trim().min(3, 'Enter house/flat number and street').max(120),
  line2: optionalText,
  landmark: optionalText,
  city: z.string().trim().min(2, 'Enter a city').max(60),
  state: z.enum(INDIAN_STATES, { errorMap: () => ({ message: 'Choose a state' }) }),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'),
  type: z.enum(['HOME', 'WORK', 'OTHER']).default('HOME'),
  isDefault: z.boolean().default(false),
});

const idParam = z.object({ id: z.string().min(1) });

async function listAddresses(uid: string) {
  return prisma.address.findMany({ where: { userId: uid }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] });
}

async function ownAddress(uid: string, id: string) {
  const a = await prisma.address.findFirst({ where: { id, userId: uid } });
  if (!a) throw notFound('Address');
  return a;
}

async function saveAddress(uid: string, data: z.infer<typeof addressSchema>, id?: string) {
  await prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId: uid } });
    const makeDefault = data.isDefault || count === 0 || (count === 1 && Boolean(id));
    if (makeDefault) await tx.address.updateMany({ where: { userId: uid }, data: { isDefault: false } });
    const payload = { ...data, isDefault: makeDefault };
    if (id) await tx.address.update({ where: { id }, data: payload });
    else await tx.address.create({ data: { ...payload, userId: uid } });
  });
  return listAddresses(uid);
}

export const customerRoutes = Router()
  .use(requireAuth)
  .get('/profile', async (req: Request, res: Response) => {
    const uid = userId(req);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: uid } });
    const [orderCount, wishlistCount, addressCount] = await Promise.all([
      prisma.order.count({ where: { userId: uid } }),
      prisma.wishlistItem.count({ where: { wishlist: { userId: uid } } }),
      prisma.address.count({ where: { userId: uid } }),
    ]);
    res.json({ user: publicUser(user), stats: { orderCount, wishlistCount, addressCount } });
  })
  .put('/profile', validate(profileSchema), async (req, res) => {
    const uid = userId(req);
    const input = valid(req, 'body', profileSchema);
    const clash = await prisma.user.findFirst({ where: { phone: input.phone, NOT: { id: uid } } });
    if (clash) throw conflict('This mobile number is used by another account', 'PHONE_TAKEN');
    const user = await prisma.user.update({
      where: { id: uid },
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      },
    });
    res.json({ user: publicUser(user) });
  })
  .put('/password', validate(passwordChangeSchema), async (req, res) => {
    const { currentPassword, newPassword } = valid(req, 'body', passwordChangeSchema);
    await changePassword(userId(req), currentPassword, newPassword);
    res.json({ message: 'Your password has been updated' });
  })
  .get('/addresses', async (req, res) => {
    res.json({ items: await listAddresses(userId(req)), states: INDIAN_STATES });
  })
  .post('/addresses', validate(addressSchema), async (req, res) => {
    res.status(201).json({ items: await saveAddress(userId(req), valid(req, 'body', addressSchema)) });
  })
  .put('/addresses/:id', validate(idParam, 'params'), validate(addressSchema), async (req, res) => {
    const uid = userId(req);
    const a = await ownAddress(uid, valid(req, 'params', idParam).id);
    res.json({ items: await saveAddress(uid, valid(req, 'body', addressSchema), a.id) });
  })
  .post('/addresses/:id/default', validate(idParam, 'params'), async (req, res) => {
    const uid = userId(req);
    const a = await ownAddress(uid, valid(req, 'params', idParam).id);
    await prisma.$transaction([
      prisma.address.updateMany({ where: { userId: uid }, data: { isDefault: false } }),
      prisma.address.update({ where: { id: a.id }, data: { isDefault: true } }),
    ]);
    res.json({ items: await listAddresses(uid) });
  })
  .delete('/addresses/:id', validate(idParam, 'params'), async (req, res) => {
    const uid = userId(req);
    const a = await ownAddress(uid, valid(req, 'params', idParam).id);
    await prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id: a.id } });
      if (a.isDefault) {
        const next = await tx.address.findFirst({ where: { userId: uid }, orderBy: { createdAt: 'asc' } });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    });
    res.json({ items: await listAddresses(uid) });
  });
