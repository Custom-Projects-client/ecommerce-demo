import type { Prisma } from '@prisma/client';

/** Shape used for product cards (listing, home rails, wishlist, related products). */
export const productCardInclude = {
  images: { orderBy: { sortOrder: 'asc' }, take: 2 },
  brand: { select: { id: true, name: true, slug: true } },
  category: { select: { id: true, name: true, slug: true } },
  variants: { select: { id: true, inventory: { select: { quantity: true } } }, orderBy: { price: 'asc' } },
} satisfies Prisma.ProductInclude;

type CardRow = Prisma.ProductGetPayload<{ include: typeof productCardInclude }>;

export function discountPercent(price: number, mrp: number) {
  return mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
}

export function toProductCard(p: CardRow) {
  const stock = p.variants.reduce((s, v) => s + (v.inventory?.quantity ?? 0), 0);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription,
    price: p.price,
    mrp: p.mrp,
    discountPercent: discountPercent(p.price, p.mrp),
    metal: p.metal,
    gender: p.gender,
    ratingAvg: Math.round(p.ratingAvg * 10) / 10,
    ratingCount: p.ratingCount,
    isNewArrival: p.isNewArrival,
    isBestSeller: p.isBestSeller,
    inStock: stock > 0,
    /** Total units across variants — lets cards show "Only N left" */
    stockLeft: stock,
    defaultVariantId: p.variants[0]?.id ?? null,
    variantCount: p.variants.length,
    images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
    brand: p.brand,
    category: p.category,
  };
}

export type ProductCard = ReturnType<typeof toProductCard>;
