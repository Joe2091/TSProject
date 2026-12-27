import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryUserRepository } from '../../../src/modules/users/user.repository.memory.ts';
import { UserService } from '../../../src/modules/users/user.service.ts';

describe('UserService', () => {
  let service: UserService;

  beforeEach(() => {
    service = new UserService(new InMemoryUserRepository());
  });

  it('treats emails that differ only in case as the same', async () => {
    const user = await service.create({ email: 'Ada@Example.com', name: 'Ada' });
    expect(user.email).toBe('ada@example.com');
    await expect(
      service.create({ email: 'ADA@example.com', name: 'Other' }),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'EMAIL_TAKEN' });
  });

  it('changes only the fields it is given', async () => {
    const user = await service.create({ email: 'ada@example.com', name: 'Ada' });
    const updated = await service.update(user.id, { name: 'Ada Lovelace' });
    expect(updated).toMatchObject({
      id: user.id,
      email: 'ada@example.com',
      name: 'Ada Lovelace',
      createdAt: user.createdAt,
    });
    expect(await service.get(user.id)).toEqual(updated);
  });

  it('reports an unknown user', async () => {
    const id = randomUUID();
    const notFound = { kind: 'not_found', code: 'USER_NOT_FOUND' };
    await expect(service.get(id)).rejects.toMatchObject(notFound);
    await expect(service.update(id, { name: 'X' })).rejects.toMatchObject(notFound);
    await expect(service.delete(id)).rejects.toMatchObject(notFound);
  });
});
