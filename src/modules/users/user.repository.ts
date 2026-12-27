import { AppError } from '../../shared/errors.ts';
import type { User } from './user.ts';

export interface Page {
  limit: number;
  offset: number;
}

/**
 * What the app needs from user storage. Any database can provide it.
 * tests/modules/users/user.repository.contract.ts checks that an implementation
 * follows these rules.
 */
export interface UserRepository {
  /** Oldest first. `total` counts every user, not only this page. */
  list(page: Page): Promise<{ items: User[]; total: number }>;
  findById(id: string): Promise<User | null>;
  /** Throws `emailTaken()` when another user has the email. */
  insert(user: User): Promise<void>;
  /** Returns false when the user does not exist. Throws `emailTaken()` like `insert`. */
  update(user: User): Promise<boolean>;
  /** Returns false when the user does not exist. */
  delete(id: string): Promise<boolean>;
}

export function emailTaken(): AppError {
  return new AppError('conflict', 'EMAIL_TAKEN', 'Email is already in use');
}
