import type { Config } from './config/config.ts';
import type { ReadinessCheck } from './modules/health/health.routes.ts';
import { InMemoryUserRepository } from './modules/users/user.repository.memory.ts';
import { UserService } from './modules/users/user.service.ts';

export interface Container {
  userService: UserService;
  /** Run by GET /health/ready, keyed by the name shown in the response. */
  readinessChecks: Record<string, ReadinessCheck>;
  /** Releases connections when the app shuts down. */
  close: () => Promise<void>;
}

/**
 * The one place that decides which implementation each part of the app uses.
 *
 * DATABASE PLUG-IN POINT (2 of 2): docs/adding-a-database.md has the full example.
 *   1. Open the connection here, using `config`.
 *   2. Replace `InMemoryUserRepository` with a class that uses the connection.
 *   3. Add a readiness check, and close the connection in `close`.
 */
export function createContainer(_config: Config): Container {
  const userRepository = new InMemoryUserRepository();

  return {
    userService: new UserService(userRepository),
    readinessChecks: {},
    close: () => Promise.resolve(),
  };
}
