import { randomUUID } from 'node:crypto';
import { AppError } from '../../shared/errors.ts';
import type { Page, UserRepository } from './user.repository.ts';
import type { User } from './user.ts';

export interface CreateUserInput {
  email: string;
  name: string;
}

export type UpdateUserInput = Partial<CreateUserInput>;

/** The rules for users. Knows nothing about HTTP or about how users are stored. */
export class UserService {
  readonly #users: UserRepository;

  constructor(users: UserRepository) {
    this.#users = users;
  }

  list(page: Page): Promise<{ items: User[]; total: number }> {
    return this.#users.list(page);
  }

  async get(id: string): Promise<User> {
    const user = await this.#users.findById(id);
    if (!user) throw userNotFound();
    return user;
  }

  async create(input: CreateUserInput): Promise<User> {
    const now = new Date();
    const user: User = {
      id: randomUUID(),
      email: normalizeEmail(input.email),
      name: input.name,
      createdAt: now,
      updatedAt: now,
    };
    await this.#users.insert(user);
    return user;
  }

  async update(id: string, changes: UpdateUserInput): Promise<User> {
    const current = await this.get(id);
    const updated: User = {
      ...current,
      email: changes.email === undefined ? current.email : normalizeEmail(changes.email),
      name: changes.name ?? current.name,
      updatedAt: new Date(),
    };
    if (!(await this.#users.update(updated))) throw userNotFound();
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.#users.delete(id))) throw userNotFound();
  }
}

/** Emails that differ only in case belong to the same user. */
function normalizeEmail(email: string): string {
  return email.toLowerCase();
}

function userNotFound(): AppError {
  return new AppError('not_found', 'USER_NOT_FOUND', 'User not found');
}
