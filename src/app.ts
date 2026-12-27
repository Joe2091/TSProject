import { randomUUID } from 'node:crypto';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import type { Config } from './config/config.ts';
import type { Container } from './container.ts';
import { healthRoutes } from './modules/health/health.routes.ts';
import { userRoutes } from './modules/users/user.routes.ts';
import { registerApiDocs } from './shared/api-docs.ts';
import { registerErrorHandling } from './shared/error-handler.ts';

/** Builds the app without listening on a port, so tests can send it requests directly. */
export async function buildApp(
  config: Config,
  container: Container,
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      ...(config.LOG_PRETTY && { transport: { target: 'pino-pretty' } }),
    },
    genReqId: () => randomUUID(),
    trustProxy: config.TRUST_PROXY ?? false,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandling(app);
  app.addHook('onClose', () => container.close());

  await app.register(helmet);
  await app.register(rateLimit, { max: config.RATE_LIMIT_MAX, timeWindow: '1 minute' });
  if (config.DOCS_ENABLED) await registerApiDocs(app);

  await app.register(healthRoutes(container.readinessChecks), { prefix: '/health' });
  await app.register(userRoutes(container.userService), { prefix: '/api/v1/users' });

  return app;
}
