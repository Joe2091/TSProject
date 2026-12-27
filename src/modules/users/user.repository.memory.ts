import type { User } from './user.ts';
import { emailTaken, type Page, type UserRepository } from './user.repository.ts';

/** Keeps users in memory: nothing to install, and everything is lost on restart. */
export class InMemoryUserRepository implements UserRepository {
  readonly #users = new Map<string, User>();

  list({ limit, offset }: Page): Promise<{ items: User[]; total: number }> {
    const users = [...this.#users.values()].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1),
    );
    return Promise.resolve({
      items: users.slice(offset, offset + limit).map((user) => ({ ...user })),
      total: users.length,
    });
  }

  findById(id: string): Promise<User | null> {
    const user = this.#users.get(id);
    return Promise.resolve(user ? { ...user } : null);
  }

  insert(user: User): Promise<void> {
    if (this.#isEmailTaken(user)) return Promise.reject(emailTaken());
    this.#users.set(user.id, { ...user });
    return Promise.resolve();
  }

  update(user: User): Promise<boolean> {
    if (!this.#users.has(user.id)) return Promise.resolve(false);
    if (this.#isEmailTaken(user)) return Promise.reject(emailTaken());
    this.#users.set(user.id, { ...user });
    return Promise.resolve(true);
  }

  delete(id: string): Promise<boolean> {
    return Promise.resolve(this.#users.delete(id));
  }

  #isEmailTaken({ id, email }: User): boolean {
    return [...this.#users.values()].some(
      (other) => other.email === email && other.id !== id,
    );
  }
}
