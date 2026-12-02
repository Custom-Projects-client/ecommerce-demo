import { describe, expect, it } from 'vitest';
import { api, DEMO_EMAIL, DEMO_PASSWORD, newCustomer, prisma } from './helpers.js';

describe('Authentication', () => {
  it('registers a customer, hashes the password and sets an httpOnly cookie', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ firstName: 'Asha', lastName: 'Rao', email: 'Asha.Rao.Test@Example.com', phone: '+91 98765 43210', password: 'Secret123' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'asha.rao.test@example.com', phone: '9876543210', firstName: 'Asha' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/swarnika_token=.+HttpOnly/i);

    const row = await prisma.user.findUniqueOrThrow({ where: { email: 'asha.rao.test@example.com' }, include: { cart: true, wishlist: true } });
    expect(row.passwordHash).toMatch(/^\$2[aby]\$10\$/);
    expect(row.passwordHash).not.toContain('Secret123');
    expect(row.cart).not.toBeNull();
    expect(row.wishlist).not.toBeNull();
  });

  it('rejects duplicate email and phone with 409', async () => {
    const dupEmail = await api()
      .post('/api/auth/register')
      .send({ firstName: 'X', lastName: 'Y', email: DEMO_EMAIL, phone: '9123456780', password: 'Secret123' });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.message).toMatch(/email/);

    const dupPhone = await api()
      .post('/api/auth/register')
      .send({ firstName: 'X', lastName: 'Y', email: 'new.person@example.com', phone: '9000010001', password: 'Secret123' });
    expect(dupPhone.status).toBe(409);
    expect(dupPhone.body.error.message).toMatch(/mobile/);
  });

  it('validates registration input with field-level errors', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ firstName: '', lastName: 'Y', email: 'not-an-email', phone: '12345', password: 'short' });
    expect(res.status).toBe(422);
    const paths = res.body.error.fields.map((f: { path: string }) => f.path);
    expect(paths).toEqual(expect.arrayContaining(['firstName', 'email', 'phone', 'password']));
  });

  it('logs in with email or mobile number and rejects wrong passwords', async () => {
    const byEmail = await api().post('/api/auth/login').send({ identifier: DEMO_EMAIL, password: DEMO_PASSWORD });
    expect(byEmail.status).toBe(200);
    expect(byEmail.body.user.firstName).toBe('Priya');

    const byPhone = await api().post('/api/auth/login').send({ identifier: '90000 10001', password: DEMO_PASSWORD });
    expect(byPhone.status).toBe(200);
    expect(byPhone.body.user.email).toBe(DEMO_EMAIL);

    const wrong = await api().post('/api/auth/login').send({ identifier: DEMO_EMAIL, password: 'nope12345' });
    expect(wrong.status).toBe(401);
    const unknown = await api().post('/api/auth/login').send({ identifier: 'ghost@example.com', password: 'nope12345' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  it('returns the current user from /me via cookie or bearer token', async () => {
    const { agent, token } = await newCustomer({ firstName: 'Mehul' });
    expect((await agent.get('/api/auth/me')).body.user.firstName).toBe('Mehul');
    const bearer = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(bearer.status).toBe(200);
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
  });

  it('logout revokes the token server-side', async () => {
    const { agent, token } = await newCustomer();
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(204);
    const after = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(after.status).toBe(401);
  });

  it('runs the demo forgot-password → reset flow', async () => {
    const { email } = await newCustomer();
    const forgot = await api().post('/api/auth/forgot-password').send({ email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.demoResetToken).toMatch(/^[a-f0-9]{48}$/);

    const unknown = await api().post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });
    expect(unknown.body.message).toBe(forgot.body.message);
    expect(unknown.body.demoResetToken).toBeNull();

    const reset = await api().post('/api/auth/reset-password').send({ token: forgot.body.demoResetToken, password: 'BrandNew123' });
    expect(reset.status).toBe(200);
    const reuse = await api().post('/api/auth/reset-password').send({ token: forgot.body.demoResetToken, password: 'Another123' });
    expect(reuse.status).toBe(400);

    expect((await api().post('/api/auth/login').send({ identifier: email, password: 'Password123' })).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ identifier: email, password: 'BrandNew123' })).status).toBe(200);
  });
});
