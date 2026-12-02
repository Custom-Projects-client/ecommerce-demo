import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { notFound } from '../../lib/errors.js';
import { valid, validate } from '../../middleware/validate.js';
import { listProducts } from '../products/products.service.js';
import { idParam, listProductsSchema } from '../products/products.schema.js';

async function findCategory(idOrSlug: string) {
  const c = await prisma.category.findFirst({ where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } });
  if (!c) throw notFound('Category');
  return c;
}

const listCategories = async (_req: Request, res: Response) => {
  const rows = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
  res.json({
    items: rows.map(({ _count, ...c }) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      imageUrl: c.imageUrl,
      isFeatured: c.isFeatured,
      productCount: _count.products,
    })),
  });
};

const getCategory = async (req: Request, res: Response) => {
  const c = await findCategory(valid(req, 'params', idParam).id);
  const productCount = await prisma.product.count({ where: { categoryId: c.id, isActive: true } });
  res.json({ category: { ...c, productCount } });
};

const categoryProducts = async (req: Request, res: Response) => {
  const c = await findCategory(valid(req, 'params', idParam).id);
  const query = valid(req, 'query', listProductsSchema);
  const result = await listProducts({ ...query, category: [c.slug] });
  res.json({ category: { id: c.id, name: c.name, slug: c.slug, description: c.description }, ...result });
};

const listBrands = async (_req: Request, res: Response) => {
  const rows = await prisma.brand.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
  res.json({
    items: rows.map(({ _count, ...b }) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      description: b.description,
      logoUrl: b.logoUrl,
      productCount: _count.products,
    })),
  });
};

export const categoryRoutes = Router()
  .get('/', listCategories)
  .get('/:id', validate(idParam, 'params'), getCategory)
  .get('/:id/products', validate(idParam, 'params'), validate(listProductsSchema, 'query'), categoryProducts);

export const brandRoutes = Router().get('/', listBrands);

// ---- Banners ----

const bannerQuery = z.object({ placement: z.enum(['HERO', 'PROMO']).optional() });

export const bannerRoutes = Router().get('/', validate(bannerQuery, 'query'), async (req, res) => {
  const { placement } = valid(req, 'query', bannerQuery);
  const items = await prisma.banner.findMany({
    where: { isActive: true, ...(placement ? { placement } : {}) },
    orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }],
  });
  res.json({ items });
});
