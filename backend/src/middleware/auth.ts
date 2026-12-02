import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { AUTH_COOKIE, verifyToken, type TokenPayload } from '../lib/jwt.js';
import { unauthorized } from '../lib/errors.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      token?: TokenPayload;
    }
  }
}

function extractToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[AUTH_COOKIE];
}

async function resolve(req: Request): Promise<boolean> {
  const raw = extractToken(req);
  if (!raw) return false;
  let payload: TokenPayload;
  try {
    payload = verifyToken(raw);
  } catch {
    return false;
  }
  const revoked = await prisma.revokedToken.findUnique({ where: { jti: payload.jti } });
  if (revoked) return false;
  req.userId = payload.sub;
  req.token = payload;
  return true;
}

/** Rejects the request with 401 unless a valid, non-revoked token is present. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (await resolve(req)) return next();
  next(unauthorized());
}

/** Attaches the user if a valid token is present, but never rejects. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  await resolve(req);
  next();
}

export function userId(req: Request): string {
  if (!req.userId) throw unauthorized();
  return req.userId;
}
