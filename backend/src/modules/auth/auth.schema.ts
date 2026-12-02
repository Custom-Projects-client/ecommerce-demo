import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^\+91/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'));

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const name = (label: string) => z.string().trim().min(1, `${label} is required`).max(50);

export const registerSchema = z.object({
  firstName: name('First name'),
  lastName: name('Last name'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: phoneSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  /** Email address or 10-digit mobile number */
  identifier: z.string().trim().min(1, 'Enter your email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is invalid'),
  password: passwordSchema,
});
