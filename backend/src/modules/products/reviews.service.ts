import type { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { conflict } from '../../lib/errors.js';
import type { createReviewSchema } from './products.schema.js';

const reviewerName = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName.charAt(0)}.`;

export async function listReviews(productId: string, page: number, limit: number) {
  const [total, rows] = await Promise.all([
    prisma.review.count({ where: { productId } }),
    prisma.review.findMany({
      where: { productId },
      include: { user: { select: { firstName: true, lastName: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return {
    items: rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      isVerifiedPurchase: r.isVerifiedPurchase,
      author: reviewerName(r.user),
      createdAt: r.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createReview(productId: string, userId: string, input: z.infer<typeof createReviewSchema>) {
  const existing = await prisma.review.findUnique({ where: { productId_userId: { productId, userId } } });
  if (existing) throw conflict('You have already reviewed this product', 'ALREADY_REVIEWED');

  const purchased = await prisma.orderItem.findFirst({
    where: { productId, order: { userId, status: 'DELIVERED' } },
    select: { id: true },
  });

  const review = await prisma.$transaction(async (tx) => {
    const created = await tx.review.create({
      data: { productId, userId, ...input, isVerifiedPurchase: Boolean(purchased) },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
    const agg = await tx.review.aggregate({ where: { productId }, _avg: { rating: true }, _count: { _all: true } });
    await tx.product.update({
      where: { id: productId },
      data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count._all },
    });
    return created;
  });

  return {
    id: review.id,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    isVerifiedPurchase: review.isVerifiedPurchase,
    author: reviewerName(review.user),
    createdAt: review.createdAt,
  };
}

/** Highly rated recent reviews for the homepage testimonials strip. */
export async function topReviews(limit = 6) {
  const rows = await prisma.review.findMany({
    where: { rating: { gte: 4 } },
    include: {
      user: { select: { firstName: true, lastName: true, addresses: { select: { city: true }, take: 1 } } },
      product: { select: { name: true, slug: true } },
    },
    orderBy: [{ rating: 'desc' }, { createdAt: 'desc' }],
    take: limit,
  });
  return rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    title: r.title,
    comment: r.comment,
    author: reviewerName(r.user),
    city: r.user.addresses[0]?.city ?? null,
    product: r.product,
    isVerifiedPurchase: r.isVerifiedPurchase,
  }));
}
