import crypto from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

export const app = createApp();
export const api = () => request(app);
export { prisma };

export const DEMO_EMAIL = 'priya.sharma@example.com';
export const DEMO_PASSWORD = 'Swarnika@123';

let phoneSeq = Number(String(Date.now()).slice(-6));

/** Registers a brand-new customer and returns an authenticated agent (cookie-based). */
export async function newCustomer(overrides: Partial<{ firstName: string; email: string }> = {}) {
  const agent = request.agent(app);
  const email = overrides.email ?? `test.${crypto.randomUUID().slice(0, 8)}@example.com`;
  const phone = `7${String(phoneSeq++).padStart(9, '0').slice(-9)}`;
  const res = await agent
    .post('/api/auth/register')
    .send({ firstName: overrides.firstName ?? 'Test', lastName: 'Customer', email, phone, password: 'Password123' });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user as { id: string; email: string }, token: res.body.token as string, email, phone };
}

/** A variant that is in stock with at least `min` units, from an active product. */
export async function stockedVariant(min = 3, exclude: string[] = []) {
  const v = await prisma.productVariant.findFirst({
    where: { inventory: { quantity: { gte: min } }, product: { isActive: true }, id: { notIn: exclude } },
    include: { inventory: true, product: true },
    orderBy: { sku: 'asc' },
  });
  if (!v) throw new Error('no stocked variant in seed data');
  return v;
}

export async function addAddress(agent: ReturnType<typeof request.agent>) {
  const res = await agent.post('/api/customers/addresses').send({
    fullName: 'Test Customer',
    phone: '9000012345',
    line1: 'Flat 101, Test Residency',
    line2: 'MG Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
    type: 'HOME',
  });
  if (res.status !== 201) throw new Error(`address failed: ${JSON.stringify(res.body)}`);
  return res.body.items[0] as { id: string };
}
