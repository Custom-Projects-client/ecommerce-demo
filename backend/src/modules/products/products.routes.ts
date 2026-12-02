import { Router, type Request, type Response } from 'express';
import { requireAuth, userId } from '../../middleware/auth.js';
import { valid, validate } from '../../middleware/validate.js';
import * as products from './products.service.js';
import * as reviews from './reviews.service.js';
import {
  createReviewSchema,
  featuredSchema,
  idParam,
  listProductsSchema,
  reviewsQuerySchema,
  searchSchema,
} from './products.schema.js';

const list = async (req: Request, res: Response) => {
  res.json(await products.listProducts(valid(req, 'query', listProductsSchema)));
};

const featured = async (req: Request, res: Response) => {
  const { type, limit } = valid(req, 'query', featuredSchema);
  res.json({ type, items: await products.featuredProducts(type, limit) });
};

const search = async (req: Request, res: Response) => {
  const { q, limit } = valid(req, 'query', searchSchema);
  res.json(await products.searchSuggestions(q, limit));
};

const details = async (req: Request, res: Response) => {
  res.json(await products.productDetails(valid(req, 'params', idParam).id));
};

const listReviews = async (req: Request, res: Response) => {
  const productId = await products.resolveProductId(valid(req, 'params', idParam).id);
  const { page, limit } = valid(req, 'query', reviewsQuerySchema);
  res.json(await reviews.listReviews(productId, page, limit));
};

const createReview = async (req: Request, res: Response) => {
  const productId = await products.resolveProductId(valid(req, 'params', idParam).id);
  const review = await reviews.createReview(productId, userId(req), valid(req, 'body', createReviewSchema));
  res.status(201).json({ review });
};

// Static paths are registered before "/:id" so they aren't captured as an id.
export const productRoutes = Router()
  .get('/', validate(listProductsSchema, 'query'), list)
  .get('/featured', validate(featuredSchema, 'query'), featured)
  .get('/search', validate(searchSchema, 'query'), search)
  .get('/:id', validate(idParam, 'params'), details)
  .get('/:id/reviews', validate(idParam, 'params'), validate(reviewsQuerySchema, 'query'), listReviews)
  .post('/:id/reviews', requireAuth, validate(idParam, 'params'), validate(createReviewSchema), createReview);
