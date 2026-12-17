import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, prisma, signIn, resetThrottle, PASSWORD } from './helpers';
import { MAX_FAILURES_PER_EMAIL } from '../src/lib/login-throttle';

beforeEach(() => resetThrottle());

describe('sessions', () => {
  it('signs in with an httpOnly cookie and never exposes the token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@stockflow.dev', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeUndefined();
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/sf_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it('rejects requests without a session', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(401);
  });

  it('requires the X-Requested-With header on cookie-authenticated writes', async () => {
    const agent = await signIn('admin@stockflow.dev');
    const res = await agent
      .post('/api/categories')
      .unset('X-Requested-With')
      .send({ name: 'CSRF attempt' });
    expect(res.status).toBe(403);
  });

  it('signs out by clearing the cookie', async () => {
    const agent = await signIn('viewer@stockflow.dev');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    await agent.post('/api/auth/logout');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('deactivated users', () => {
  it('lose access immediately, even with a valid session', async () => {
    const sales = await signIn('sales@stockflow.dev');
    expect((await sales.get('/api/customers')).status).toBe(200);

    const admin = await signIn('admin@stockflow.dev');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'sales@stockflow.dev' } });
    const off = await admin.patch(`/api/users/${user.id}`).send({ isActive: false });
    expect(off.status).toBe(200);

    expect((await sales.get('/api/customers')).status).toBe(401);

    await admin.patch(`/api/users/${user.id}`).send({ isActive: true });
    expect((await sales.get('/api/customers')).status).toBe(200);
  });

  it('pick up role changes immediately', async () => {
    const viewer = await signIn('viewer@stockflow.dev');
    expect((await viewer.post('/api/categories').send({ name: 'Role test A' })).status).toBe(403);

    await prisma.user.update({ where: { email: 'viewer@stockflow.dev' }, data: { role: 'MANAGER' } });
    try {
      expect((await viewer.post('/api/categories').send({ name: 'Role test B' })).status).toBe(201);
    } finally {
      await prisma.user.update({ where: { email: 'viewer@stockflow.dev' }, data: { role: 'VIEWER' } });
    }
  });
});

describe('login throttling', () => {
  it('blocks an account after repeated wrong passwords', async () => {
    const email = 'warehouse@stockflow.dev';
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL; i++) {
      const res = await request(app).post('/api/auth/login').send({ email, password: 'wrong' });
      expect(res.status).toBe(401);
    }
    const blocked = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

    // Other accounts are unaffected.
    const other = await request(app)
      .post('/api/auth/login')
      .send({ email: 'manager@stockflow.dev', password: PASSWORD });
    expect(other.status).toBe(200);
  });

  it('resets the count after a successful login', async () => {
    const email = 'purchasing@stockflow.dev';
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) {
      await request(app).post('/api/auth/login').send({ email, password: 'wrong' });
    }
    expect((await request(app).post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email, password: 'wrong' })).status).toBe(401);
  });
});
