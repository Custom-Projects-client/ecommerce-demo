import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { notFound } from '../../lib/errors.js';
import { discountPercent, productCardInclude, toProductCard } from '../../lib/catalog.js';
import type { ListProductsQuery } from './products.schema.js';

function searchWhere(q: string): Prisma.ProductWhereInput {
  const contains = { contains: q, mode: 'insensitive' as const };
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return {
    OR: [
      { name: contains },
      { shortDescription: contains },
      { metal: contains },
      { sku: { equals: q.toUpperCase() } },
      { tags: { hasSome: words } },
      { brand: { name: contains } },
      { category: { name: contains } },
    ],
  };
}

/** Filters that define "which part of the catalogue" — used for facet counts. */
function scopeWhere(f: Pick<ListProductsQuery, 'q' | 'category' | 'gender'>): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [{ isActive: true }];
  if (f.q) and.push(searchWhere(f.q));
  if (f.category.length) and.push({ category: { slug: { in: f.category } } });
  if (f.gender) and.push({ gender: { in: [f.gender, 'UNISEX'] } });
  return { AND: and };
}

function fullWhere(f: ListProductsQuery): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [scopeWhere(f)];
  if (f.brand.length) and.push({ brand: { slug: { in: f.brand } } });
  if (f.metal.length) and.push({ metal: { in: f.metal, mode: 'insensitive' } });
  if (f.minPrice !== undefined) and.push({ price: { gte: f.minPrice } });
  if (f.maxPrice !== undefined) and.push({ price: { lte: f.maxPrice } });
  if (f.minRating !== undefined) and.push({ ratingAvg: { gte: f.minRating } });
  if (f.inStock) and.push({ variants: { some: { inventory: { quantity: { gt: 0 } } } } });
  if (f.onSale) and.push({ price: { lt: prisma.product.fields.mrp } });
  return { AND: and };
}

function orderBy(sort: ListProductsQuery['sort'], hasQuery: boolean): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case 'newest':
      return [{ createdAt: 'desc' }, { id: 'asc' }];
    case 'price_asc':
      return [{ price: 'asc' }, { id: 'asc' }];
    case 'price_desc':
      return [{ price: 'desc' }, { id: 'asc' }];
    case 'popular':
      return [{ soldCount: 'desc' }, { id: 'asc' }];
    case 'rating':
      return [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }, { id: 'asc' }];
    default:
      return hasQuery
        ? [{ soldCount: 'desc' }, { id: 'asc' }]
        : [{ isFeatured: 'desc' }, { soldCount: 'desc' }, { id: 'asc' }];
  }
}

export async function listProducts(f: ListProductsQuery) {
  const where = fullWhere(f);
  const scope = scopeWhere(f);
  const [total, rows, brandGroups, metalGroups, priceRange, brands] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: productCardInclude,
      orderBy: orderBy(f.sort, Boolean(f.q)),
      skip: (f.page - 1) * f.limit,
      take: f.limit,
    }),
    prisma.product.groupBy({ by: ['brandId'], where: scope, _count: { _all: true } }),
    prisma.product.groupBy({ by: ['metal'], where: scope, _count: { _all: true }, orderBy: { metal: 'asc' } }),
    prisma.product.aggregate({ where: scope, _min: { price: true }, _max: { price: true } }),
    prisma.brand.findMany({ select: { id: true, name: true, slug: true }, orderBy: { name: 'asc' } }),
  ]);
  const brandCount = new Map(brandGroups.map((g) => [g.brandId, g._count._all]));
  return {
    items: rows.map(toProductCard),
    pagination: { page: f.page, limit: f.limit, total, totalPages: Math.max(1, Math.ceil(total / f.limit)) },
    facets: {
      brands: brands
        .filter((b) => brandCount.has(b.id))
        .map((b) => ({ slug: b.slug, name: b.name, count: brandCount.get(b.id)! })),
      metals: metalGroups.map((g) => ({ value: g.metal, count: g._count._all })),
      price: { min: priceRange._min.price ?? 0, max: priceRange._max.price ?? 0 },
    },
  };
}

export async function featuredProducts(type: 'featured' | 'trending' | 'bestsellers' | 'new', limit: number) {
  const flag: Prisma.ProductWhereInput = {
    featured: { isFeatured: true },
    trending: { isTrending: true },
    bestsellers: { isBestSeller: true },
    new: { isNewArrival: true },
  }[type];
  const order: Prisma.ProductOrderByWithRelationInput =
    type === 'new' ? { createdAt: 'desc' } : type === 'bestsellers' ? { soldCount: 'desc' } : { ratingAvg: 'desc' };
  const rows = await prisma.product.findMany({
    where: { isActive: true, ...flag },
    include: productCardInclude,
    orderBy: [order, { id: 'asc' }],
    take: limit,
  });
  return rows.map(toProductCard);
}

export async function searchSuggestions(q: string, limit: number) {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, ...searchWhere(q) },
      include: productCardInclude,
      orderBy: [{ soldCount: 'desc' }, { id: 'asc' }],
      take: limit,
    }),
    prisma.category.findMany({
      where: { name: { contains: q, mode: 'insensitive' } },
      select: { id: true, name: true, slug: true },
      take: 4,
    }),
  ]);
  return { query: q, products: products.map(toProductCard), categories };
}

function byIdOrSlug(idOrSlug: string): Prisma.ProductWhereInput {
  return { OR: [{ id: idOrSlug }, { slug: idOrSlug }], isActive: true };
}

export async function productDetails(idOrSlug: string) {
  const p = await prisma.product.findFirst({
    where: byIdOrSlug(idOrSlug),
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      brand: true,
      category: { select: { id: true, name: true, slug: true } },
      variants: { include: { inventory: true }, orderBy: [{ price: 'asc' }] },
    },
  });
  if (!p) throw notFound('Product');

  const [ratingGroups, related] = await Promise.all([
    prisma.review.groupBy({ by: ['rating'], where: { productId: p.id }, _count: { _all: true } }),
    prisma.product.findMany({
      where: { isActive: true, categoryId: p.categoryId, id: { not: p.id } },
      include: productCardInclude,
      orderBy: [{ soldCount: 'desc' }, { id: 'asc' }],
      take: 8,
    }),
  ]);
  const breakdown = [5, 4, 3, 2, 1].map((r) => ({
    rating: r,
    count: ratingGroups.find((g) => g.rating === r)?._count._all ?? 0,
  }));

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    shortDescription: p.shortDescription,
    description: p.description,
    metal: p.metal,
    gender: p.gender,
    weightGrams: p.weightGrams,
    price: p.price,
    mrp: p.mrp,
    discountPercent: discountPercent(p.price, p.mrp),
    specifications: p.specifications as Record<string, string>,
    tags: p.tags,
    ratingAvg: Math.round(p.ratingAvg * 10) / 10,
    ratingCount: p.ratingCount,
    ratingBreakdown: breakdown,
    isNewArrival: p.isNewArrival,
    isBestSeller: p.isBestSeller,
    images: p.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
    brand: { id: p.brand.id, name: p.brand.name, slug: p.brand.slug, description: p.brand.description },
    category: p.category,
    variants: p.variants.map((v) => {
      const qty = v.inventory?.quantity ?? 0;
      return {
        id: v.id,
        sku: v.sku,
        name: v.name,
        purity: v.purity,
        size: v.size,
        price: v.price,
        mrp: v.mrp,
        discountPercent: discountPercent(v.price, v.mrp),
        isDefault: v.isDefault,
        stock: qty,
        stockStatus: qty <= 0 ? 'OUT_OF_STOCK' : qty <= (v.inventory?.lowStockThreshold ?? 3) ? 'LOW_STOCK' : 'IN_STOCK',
      };
    }),
    related: related.map(toProductCard),
  };
}

export async function resolveProductId(idOrSlug: string) {
  const p = await prisma.product.findFirst({ where: byIdOrSlug(idOrSlug), select: { id: true } });
  if (!p) throw notFound('Product');
  return p.id;
}
