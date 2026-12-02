import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { notFound } from '../../lib/errors.js';
import { productCardInclude, toProductCard } from '../../lib/catalog.js';
import { requireAuth, userId } from '../../middleware/auth.js';
import { valid, validate } from '../../middleware/validate.js';
import { addItem } from '../cart/cart.service.js';

async function wishlistFor(uid: string) {
  return prisma.wishlist.upsert({ where: { userId: uid }, update: {}, create: { userId: uid } });
}

async function snapshot(uid: string) {
  const wl = await wishlistFor(uid);
  const items = await prisma.wishlistItem.findMany({
    where: { wishlistId: wl.id, product: { isActive: true } },
    include: { product: { include: productCardInclude } },
    orderBy: { createdAt: 'desc' },
  });
  return {
    items: items.map((i) => ({ id: i.id, addedAt: i.createdAt, product: toProductCard(i.product) })),
    productIds: items.map((i) => i.productId),
  };
}

const addSchema = z.object({ productId: z.string().min(1, 'productId is required') });
const idParam = z.object({ id: z.string().min(1) });
const moveSchema = z.object({ variantId: z.string().min(1).optional() });

/** `:id` may be the wishlist item id or the product id — the UI usually only knows the product. */
async function findItem(uid: string, id: string) {
  const wl = await wishlistFor(uid);
  const item = await prisma.wishlistItem.findFirst({ where: { wishlistId: wl.id, OR: [{ id }, { productId: id }] } });
  if (!item) throw notFound('Wishlist item');
  return item;
}

export const wishlistRoutes = Router()
  .use(requireAuth)
  .get('/', async (req: Request, res: Response) => {
    res.json({ wishlist: await snapshot(userId(req)) });
  })
  .post('/', validate(addSchema), async (req, res) => {
    const uid = userId(req);
    const { productId } = valid(req, 'body', addSchema);
    const product = await prisma.product.findFirst({ where: { id: productId, isActive: true }, select: { id: true } });
    if (!product) throw notFound('Product');
    const wl = await wishlistFor(uid);
    await prisma.wishlistItem.upsert({
      where: { wishlistId_productId: { wishlistId: wl.id, productId } },
      update: {},
      create: { wishlistId: wl.id, productId },
    });
    res.status(201).json({ wishlist: await snapshot(uid) });
  })
  .post('/:id/move-to-cart', validate(idParam, 'params'), validate(moveSchema), async (req, res) => {
    const uid = userId(req);
    const item = await findItem(uid, valid(req, 'params', idParam).id);
    const { variantId } = valid(req, 'body', moveSchema);
    const cart = await addItem(uid, variantId ? { variantId, quantity: 1 } : { productId: item.productId, quantity: 1 });
    await prisma.wishlistItem.delete({ where: { id: item.id } });
    res.json({ wishlist: await snapshot(uid), cart });
  })
  .delete('/:id', validate(idParam, 'params'), async (req, res) => {
    const uid = userId(req);
    const item = await findItem(uid, valid(req, 'params', idParam).id);
    await prisma.wishlistItem.delete({ where: { id: item.id } });
    res.json({ wishlist: await snapshot(uid) });
  });
