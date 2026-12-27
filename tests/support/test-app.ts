import type { FastifyInstance } from 'fastify';
import { onTestFinished } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config/config.ts';
import type { Container } from '../../src/container.ts';
import { InMemoryUserRepository } from '../../src/modules/users/user.repository.memory.ts';
import { UserService } from '../../src/modules/users/user.service.ts';

interface TestAppOptions {
  env?: Record<string, string>;
  /** Replaces parts of the app, for example with a fake. */
  container?: Partial<Container>;
}

/**
 * A fresh app with its own empty in-memory storage, closed when the test ends.
 * It stays in memory even when the real app uses a database, so these tests stay fast.
 */
export async function createTestApp({
  env,
  container,
}: TestAppOptions = {}): Promise<FastifyInstance> {
  const config = loadConfig({ LOG_LEVEL: 'silent', ...env });
  const app = await buildApp(config, {
    userService: new UserService(new InMemoryUserRepository()),
    readinessChecks: {},
    close: () => Promise.resolve(),
    ...container,
  });
  onTestFinished(() => app.close());
  return app;
}
