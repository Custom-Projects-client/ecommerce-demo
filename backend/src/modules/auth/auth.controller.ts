import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { AUTH_COOKIE } from '../../lib/jwt.js';
import { userId } from '../../middleware/auth.js';
import { valid } from '../../middleware/validate.js';
import * as service from './auth.service.js';
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from './auth.schema.js';

function setAuthCookie(res: Response, token: string) {
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    maxAge: env.JWT_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export async function register(req: Request, res: Response) {
  const { user, token } = await service.register(valid(req, 'body', registerSchema));
  setAuthCookie(res, token);
  res.status(201).json({ user, token });
}

export async function login(req: Request, res: Response) {
  const { user, token } = await service.login(valid(req, 'body', loginSchema));
  setAuthCookie(res, token);
  res.json({ user, token });
}

export async function logout(req: Request, res: Response) {
  if (req.token) await service.logout(req.token);
  res.clearCookie(AUTH_COOKIE, { path: '/' });
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  res.json({ user: await service.me(userId(req)) });
}

export async function forgotPassword(req: Request, res: Response) {
  res.json(await service.forgotPassword(valid(req, 'body', forgotPasswordSchema).email));
}

export async function resetPassword(req: Request, res: Response) {
  const { token, password } = valid(req, 'body', resetPasswordSchema);
  await service.resetPassword(token, password);
  res.json({ message: 'Your password has been reset. You can now log in.' });
}
