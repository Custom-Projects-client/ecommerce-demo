import { z } from 'zod';

const csv = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) =>
    (Array.isArray(v) ? v : (v ?? '').split(','))
      .map((s) => s.trim())
      .filter(Boolean),
  );

const bool = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true' || v === '1'));

export const SORTS = ['relevance', 'newest', 'price_asc', 'price_desc', 'popular', 'rating'] as const;

export const listProductsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    q: z.string().trim().max(100).optional(),
    category: csv,
    brand: csv,
    metal: csv,
    gender: z.enum(['WOMEN', 'MEN', 'KIDS', 'UNISEX']).optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    inStock: bool,
    onSale: bool,
    sort: z.enum(SORTS).default('relevance'),
  })
  .refine((v) => v.minPrice === undefined || v.maxPrice === undefined || v.minPrice <= v.maxPrice, {
    message: 'Minimum price cannot be more than maximum price',
    path: ['minPrice'],
  });

export type ListProductsQuery = z.infer<typeof listProductsSchema>;

export const featuredSchema = z.object({
  type: z.enum(['featured', 'trending', 'bestsellers', 'new']).default('featured'),
  limit: z.coerce.number().int().min(1).max(24).default(8),
});

export const searchSchema = z.object({
  q: z.string().trim().min(1, 'Enter something to search for').max(100),
  limit: z.coerce.number().int().min(1).max(20).default(6),
});

export const idParam = z.object({ id: z.string().min(1).max(200) });

export const reviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Choose a rating').max(5),
  title: z.string().trim().min(3, 'Add a short title').max(80),
  comment: z.string().trim().min(10, 'Tell us a little more (at least 10 characters)').max(1000),
});
