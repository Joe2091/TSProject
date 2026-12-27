import { describe, expect, it, vi } from 'vitest';
import { createTestApp } from './support/test-app.ts';

describe('health', () => {
  it('reports that the process is alive', async () => {
    const app = await createTestApp();
    const response = await app.inject('/health/live');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('is ready when every check passes', async () => {
    const app = await createTestApp({
      container: { readinessChecks: { database: () => Promise.resolve() } },
    });
    const response = await app.inject('/health/ready');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', checks: { database: 'ok' } });
  });

  it('is unavailable when a check fails, without revealing why', async () => {
    const app = await createTestApp({
      container: {
        readinessChecks: {
          cache: () => Promise.resolve(),
          database: () => Promise.reject(new Error('password rejected')),
        },
      },
    });
    const response = await app.inject('/health/ready');
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      status: 'unavailable',
      checks: { cache: 'ok', database: 'failed' },
    });
  });
});

describe('errors', () => {
  it('returns the standard body for an unknown route', async () => {
    const app = await createTestApp();
    const response = await app.inject('/nope');
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route not found',
        requestId: expect.any(String) as string,
      },
    });
  });

  it('returns 400 for malformed JSON', async () => {
    const app = await createTestApp();
    app.post('/echo', (request) => request.body);
    const response = await app.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'application/json' },
      body: '{"name":',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('hides the details of unexpected errors', async () => {
    const app = await createTestApp();
    app.get('/boom', () => {
      throw new Error('secret connection string');
    });
    const response = await app.inject('/boom');
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain('secret');
    expect(response.json()).toMatchObject({ error: { code: 'INTERNAL_ERROR' } });
  });
});

describe('protection', () => {
  it('sends security headers', async () => {
    const app = await createTestApp();
    const response = await app.inject('/health/live');
    expect(response.headers).toHaveProperty('content-security-policy');
    expect(response.headers).toHaveProperty('x-content-type-options', 'nosniff');
  });

  it('limits repeated requests but never health checks', async () => {
    const app = await createTestApp({ env: { RATE_LIMIT_MAX: '1' } });
    app.get('/limited', () => 'ok');
    expect((await app.inject('/limited')).statusCode).toBe(200);
    const limited = await app.inject('/limited');
    expect(limited.statusCode).toBe(429);
    expect(limited.json()).toMatchObject({ error: { code: 'TOO_MANY_REQUESTS' } });

    await app.inject('/health/live');
    expect((await app.inject('/health/live')).statusCode).toBe(200);
  });

  it('only believes forwarded addresses from a trusted proxy', async () => {
    const headers = { 'x-forwarded-for': '203.0.113.7' };
    const ipSeenBy = async (env: Record<string, string>): Promise<string> => {
      const app = await createTestApp({ env });
      app.get('/ip', (request) => ({ ip: request.ip }));
      const response = await app.inject({ url: '/ip', headers });
      return response.json<{ ip: string }>().ip;
    };
    expect(await ipSeenBy({})).toBe('127.0.0.1');
    expect(await ipSeenBy({ TRUST_PROXY: '127.0.0.1' })).toBe('203.0.113.7');
  });
});

describe('API docs', () => {
  it('describes the routes when enabled', async () => {
    const app = await createTestApp({ env: { DOCS_ENABLED: 'true' } });
    expect((await app.inject('/docs/')).statusCode).toBe(200);
    const response = await app.inject('/docs/json');
    expect(response.json<{ paths: object }>().paths).toHaveProperty('/health/ready');
  });

  it('is absent when disabled', async () => {
    const app = await createTestApp();
    expect((await app.inject('/docs/')).statusCode).toBe(404);
  });
});

it('closes the container when the app closes', async () => {
  const close = vi.fn(() => Promise.resolve());
  const app = await createTestApp({ container: { close } });
  await app.close();
  expect(close).toHaveBeenCalledOnce();
});
