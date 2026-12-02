import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { productRoutes } from './modules/products/products.routes.js';
import { bannerRoutes, brandRoutes, categoryRoutes } from './modules/catalog/catalog.routes.js';
import { contentRoutes } from './modules/content/content.routes.js';
import { cartRoutes } from './modules/cart/cart.routes.js';
import { wishlistRoutes } from './modules/wishlist/wishlist.routes.js';
import { customerRoutes } from './modules/customers/customers.routes.js';
import { couponRoutes } from './modules/coupons/coupons.routes.js';
import { orderRoutes } from './modules/orders/orders.routes.js';
import { paymentRoutes } from './modules/payments/payments.routes.js';
import { mediaRoutes } from './modules/media/media.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.set('query parser', 'extended');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  const api = express.Router();
  api.use('/auth', authRoutes);
  api.use('/products', productRoutes);
  api.use('/categories', categoryRoutes);
  api.use('/brands', brandRoutes);
  api.use('/banners', bannerRoutes);
  api.use('/cart', cartRoutes);
  api.use('/wishlist', wishlistRoutes);
  api.use('/customers', customerRoutes);
  api.use('/coupons', couponRoutes);
  api.use('/orders', orderRoutes);
  api.use('/payments', paymentRoutes);
  api.use('/', contentRoutes); // /home, /newsletter, /contact

  app.use('/api', api);
  app.use('/media', mediaRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
