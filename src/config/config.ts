import { z } from 'zod';

/**
 * Every setting the app reads from the environment.
 * Add a setting here and in .env.example, and use it through `Config`; nothing else
 * should read `process.env`.
 */
const configSchema = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  LOG_PRETTY: z.stringbool().default(false),
  DOCS_ENABLED: z.stringbool().default(false),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  TRUST_PROXY: z.string().optional(),
  // DATABASE PLUG-IN POINT (1 of 2): add the connection setting, e.g.
  // DATABASE_URL: z.url(),
  // Then see src/container.ts and docs/adding-a-database.md.
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: Record<string, string | undefined>): Config {
  // `PORT=` in a .env file arrives as an empty string and means "not set".
  const provided = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ''),
  );
  const result = configSchema.safeParse(provided);
  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
