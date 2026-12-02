import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as c from './auth.controller.js';
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from './auth.schema.js';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 10_000 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please try again in a few minutes.' } },
});

export const authRoutes = Router()
  .post('/register', authLimiter, validate(registerSchema), c.register)
  .post('/login', authLimiter, validate(loginSchema), c.login)
  .post('/logout', optionalAuth, c.logout)
  .get('/me', requireAuth, c.me)
  .post('/forgot-password', authLimiter, validate(forgotPasswordSchema), c.forgotPassword)
  .post('/reset-password', authLimiter, validate(resetPasswordSchema), c.resetPassword);
