import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { User } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { signToken, type TokenPayload } from '../../lib/jwt.js';
import { badRequest, conflict, unauthorized } from '../../lib/errors.js';
import type { loginSchema, registerSchema } from './auth.schema.js';

const BCRYPT_ROUNDS = 10;
const RESET_TOKEN_MINUTES = 30;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export function publicUser(u: User) {
  return {
    id: u.id,
    email: u.email,
    phone: u.phone,
    firstName: u.firstName,
    lastName: u.lastName,
    dateOfBirth: u.dateOfBirth ? u.dateOfBirth.toISOString().slice(0, 10) : null,
    createdAt: u.createdAt,
  };
}

export async function register(input: z.infer<typeof registerSchema>) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: input.email }, { phone: input.phone }] },
  });
  if (existing) {
    throw conflict(
      existing.email === input.email
        ? 'An account with this email already exists'
        : 'An account with this mobile number already exists',
      'ACCOUNT_EXISTS',
    );
  }
  const user = await prisma.user.create({
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      cart: { create: {} },
      wishlist: { create: {} },
    },
  });
  return { user: publicUser(user), ...signToken(user.id) };
}

export async function login(input: z.infer<typeof loginSchema>) {
  const id = input.identifier.toLowerCase().replace(/[\s-]/g, '').replace(/^\+91/, '');
  const user = await prisma.user.findFirst({ where: id.includes('@') ? { email: id } : { phone: id } });
  // Compare against a dummy hash when the user doesn't exist, so timing doesn't reveal accounts.
  const hash = user?.passwordHash ?? DUMMY_HASH;
  const ok = await bcrypt.compare(input.password, hash);
  if (!user || !ok) throw unauthorized('Incorrect email/mobile number or password');
  return { user: publicUser(user), ...signToken(user.id) };
}

export async function logout(token: TokenPayload) {
  await prisma.revokedToken.upsert({
    where: { jti: token.jti },
    update: {},
    create: { jti: token.jti, userId: token.sub, expiresAt: new Date(token.exp * 1000) },
  });
  // Housekeeping: drop revocations whose tokens have expired anyway.
  await prisma.revokedToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  return publicUser(user);
}

const hashToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

/**
 * Demo forgot-password flow. A real store would email the link; the demo returns the token
 * in the response so the reset can be completed in the browser. Unknown emails get the same
 * generic message (without a token) so the endpoint doesn't reveal which emails are registered.
 */
export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  const message = 'If an account exists for this email, a password reset link has been sent.';
  if (!user) return { message, demoResetToken: null };
  const token = crypto.randomBytes(24).toString('hex');
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetToken: hashToken(token),
      passwordResetExpiry: new Date(Date.now() + RESET_TOKEN_MINUTES * 60_000),
    },
  });
  return { message, demoResetToken: token };
}

export async function resetPassword(token: string, password: string) {
  const user = await prisma.user.findUnique({ where: { passwordResetToken: hashToken(token) } });
  if (!user || !user.passwordResetExpiry || user.passwordResetExpiry < new Date()) {
    throw badRequest('This reset link is invalid or has expired', 'INVALID_RESET_TOKEN');
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      passwordResetToken: null,
      passwordResetExpiry: null,
    },
  });
}

export async function changePassword(userId: string, current: string, next: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
    throw badRequest('Your current password is incorrect', 'WRONG_PASSWORD');
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(next, BCRYPT_ROUNDS) },
  });
}
