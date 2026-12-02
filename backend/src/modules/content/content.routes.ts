import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { valid, validate } from '../../middleware/validate.js';
import { featuredProducts } from '../products/products.service.js';
import { topReviews } from '../products/reviews.service.js';
import { phoneSchema } from '../auth/auth.schema.js';

/** Everything the homepage needs, in one round trip. */
const home = async (_req: Request, res: Response) => {
  const [banners, categories, featured, trending, bestSellers, newArrivals, reviews] = await Promise.all([
    prisma.banner.findMany({ where: { isActive: true }, orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }] }),
    prisma.category.findMany({
      orderBy: [{ isFeatured: 'desc' }, { sortOrder: 'asc' }],
      include: { _count: { select: { products: { where: { isActive: true } } } } },
    }),
    featuredProducts('featured', 8),
    featuredProducts('trending', 8),
    featuredProducts('bestsellers', 8),
    featuredProducts('new', 8),
    topReviews(6),
  ]);
  res.json({
    heroBanners: banners.filter((b) => b.placement === 'HERO'),
    promoBanners: banners.filter((b) => b.placement === 'PROMO'),
    categories: categories.map(({ _count, ...c }) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      imageUrl: c.imageUrl,
      isFeatured: c.isFeatured,
      productCount: _count.products,
    })),
    featured,
    trending,
    bestSellers,
    newArrivals,
    reviews,
  });
};

const newsletterSchema = z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address') });

const subscribe = async (req: Request, res: Response) => {
  const { email } = valid(req, 'body', newsletterSchema);
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  if (!existing) await prisma.newsletterSubscriber.create({ data: { email } });
  res.status(existing ? 200 : 201).json({
    message: existing ? 'You are already subscribed — thank you!' : 'Thank you for subscribing!',
  });
};

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: phoneSchema.optional().or(z.literal('').transform(() => undefined)),
  subject: z.string().trim().min(3, 'Add a subject').max(120),
  message: z.string().trim().min(10, 'Message should be at least 10 characters').max(2000),
});

const contact = async (req: Request, res: Response) => {
  const msg = await prisma.contactMessage.create({ data: valid(req, 'body', contactSchema) });
  res.status(201).json({
    message: 'Thanks for writing to us. Our team will get back to you within 24 hours.',
    reference: `SW-${msg.id.slice(-6).toUpperCase()}`,
  });
};

export const contentRoutes = Router()
  .get('/home', home)
  .post('/newsletter', validate(newsletterSchema), subscribe)
  .post('/contact', validate(contactSchema), contact);
