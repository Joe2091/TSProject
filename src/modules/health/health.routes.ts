import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';

/** Resolves when the dependency is usable and rejects when it is not. */
export type ReadinessCheck = () => Promise<void>;

const readinessSchema = z.object({
  status: z.enum(['ok', 'unavailable']),
  checks: z.record(z.string(), z.enum(['ok', 'failed'])),
});

export function healthRoutes(
  checks: Record<string, ReadinessCheck>,
): FastifyPluginCallbackZod {
  return (app, _options, done) => {
    // Is the process running? Failing this should restart the app.
    app.get(
      '/live',
      {
        config: { rateLimit: false },
        schema: {
          tags: ['health'],
          response: { 200: z.object({ status: z.literal('ok') }) },
        },
      },
      () => ({ status: 'ok' as const }),
    );

    // Can it serve requests? Failing this should stop traffic until it recovers.
    app.get(
      '/ready',
      {
        config: { rateLimit: false },
        schema: {
          tags: ['health'],
          response: { 200: readinessSchema, 503: readinessSchema },
        },
      },
      async (request, reply) => {
        const results = await Promise.all(
          Object.entries(checks).map(async ([name, check]) => {
            try {
              await check();
              return [name, 'ok'] as const;
            } catch (error) {
              request.log.error({ err: error, check: name }, 'Readiness check failed');
              return [name, 'failed'] as const;
            }
          }),
        );
        const ready = results.every(([, result]) => result === 'ok');
        return reply.code(ready ? 200 : 503).send({
          status: ready ? 'ok' : 'unavailable',
          checks: Object.fromEntries(results),
        });
      },
    );

    done();
  };
}
