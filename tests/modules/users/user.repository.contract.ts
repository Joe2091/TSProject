import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { UserRepository } from '../../../src/modules/users/user.repository.ts';
import type { User } from '../../../src/modules/users/user.ts';

/**
 * The rules every UserRepository must follow. Run it against each implementation; if it
 * passes, the implementation can be swapped in without changing the rest of the app.
 *
 * `createEmpty` must return a repository with no users in it.
 */
export function describeUserRepository(
  name: string,
  createEmpty: () => UserRepository | Promise<UserRepository>,
): void {
  describe(`${name} follows the UserRepository contract`, () => {
    let users: UserRepository;

    beforeEach(async () => {
      users = await createEmpty();
    });

    it('returns a stored user unchanged', async () => {
      const user = makeUser();
      await users.insert(user);
      expect(await users.findById(user.id)).toEqual(user);
    });

    it('returns null for an unknown id', async () => {
      expect(await users.findById(randomUUID())).toBeNull();
    });

    it('lists a page, oldest first, with the full total', async () => {
      const [first, second, third] = [1, 2, 3].map((day) =>
        makeUser({ createdAt: new Date(Date.UTC(2026, 0, day)) }),
      ) as [User, User, User];
      for (const user of [third, first, second]) await users.insert(user);

      expect(await users.list({ limit: 2, offset: 0 })).toEqual({
        items: [first, second],
        total: 3,
      });
      expect(await users.list({ limit: 2, offset: 2 })).toEqual({
        items: [third],
        total: 3,
      });
      expect(await users.list({ limit: 2, offset: 10 })).toEqual({ items: [], total: 3 });
    });

    it('rejects a second user with the same email', async () => {
      const user = makeUser();
      await users.insert(user);
      await expect(users.insert(makeUser({ email: user.email }))).rejects.toMatchObject({
        code: 'EMAIL_TAKEN',
      });
    });

    it('lets only one of two simultaneous inserts take an email', async () => {
      const email = 'race@example.com';
      const results = await Promise.allSettled([
        users.insert(makeUser({ email })),
        users.insert(makeUser({ email })),
      ]);
      expect(results.map((result) => result.status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
    });

    it('updates a user, who may keep their own email', async () => {
      const user = makeUser();
      await users.insert(user);
      const renamed = { ...user, name: 'Renamed' };
      expect(await users.update(renamed)).toBe(true);
      expect(await users.findById(user.id)).toEqual(renamed);
    });

    it("rejects an update that takes another user's email", async () => {
      const [a, b] = [makeUser(), makeUser()];
      await users.insert(a);
      await users.insert(b);
      await expect(users.update({ ...b, email: a.email })).rejects.toMatchObject({
        code: 'EMAIL_TAKEN',
      });
    });

    it('returns false when updating an unknown user', async () => {
      expect(await users.update(makeUser())).toBe(false);
    });

    it('deletes a user once', async () => {
      const user = makeUser();
      await users.insert(user);
      expect(await users.delete(user.id)).toBe(true);
      expect(await users.findById(user.id)).toBeNull();
      expect(await users.delete(user.id)).toBe(false);
    });
  });
}

function makeUser(overrides: Partial<User> = {}): User {
  const id = randomUUID();
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id,
    email: `${id}@example.com`,
    name: 'Ada',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
