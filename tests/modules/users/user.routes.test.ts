import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestApp } from '../../support/test-app.ts';

const url = '/api/v1/users';
const ada = { email: 'ada@example.com', name: 'Ada' };

describe('user routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await createTestApp();
  });

  async function createAda(): Promise<{ id: string }> {
    const response = await app.inject({ method: 'POST', url, body: ada });
    expect(response.statusCode).toBe(201);
    return response.json();
  }

  it('creates, reads, updates and deletes a user', async () => {
    const created = await createAda();
    expect(created).toEqual({
      ...ada,
      id: expect.any(String) as string,
      createdAt: expect.any(String) as string,
      updatedAt: expect.any(String) as string,
    });

    const userUrl = `${url}/${created.id}`;
    expect((await app.inject(userUrl)).json()).toEqual(created);

    const patched = await app.inject({
      method: 'PATCH',
      url: userUrl,
      body: { name: 'Ada Lovelace' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({ ...ada, name: 'Ada Lovelace' });

    const deleted = await app.inject({ method: 'DELETE', url: userUrl });
    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe('');
    expect((await app.inject(userUrl)).statusCode).toBe(404);
  });

  it('lists users a page at a time', async () => {
    await createAda();
    const response = await app.inject(`${url}?limit=1&offset=1`);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ items: [], total: 1 });
  });

  it('returns 409 when the email is in use', async () => {
    await createAda();
    const response = await app.inject({ method: 'POST', url, body: ada });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'EMAIL_TAKEN' } });
  });

  it('returns 404 for an unknown user', async () => {
    const response = await app.inject(`${url}/${randomUUID()}`);
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'USER_NOT_FOUND' } });
  });

  it('names the invalid fields', async () => {
    const response = await app.inject({
      method: 'POST',
      url,
      body: { email: 'not-an-email', name: '   ' },
    });
    expect(response.statusCode).toBe(400);
    const { error } = response.json<{
      error: { code: string; details: { path: string }[] };
    }>();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details.map((detail) => detail.path)).toEqual(['/email', '/name']);
  });

  it.each([
    ['an id that is not a UUID', 'GET', `${url}/123`, undefined],
    ['a page that is too large', 'GET', `${url}?limit=1000`, undefined],
    ['an empty update', 'PATCH', `${url}/${randomUUID()}`, {}],
  ] as const)('rejects %s', async (_case, method, target, body) => {
    const response = await app.inject({ method, url: target, ...(body && { body }) });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});
