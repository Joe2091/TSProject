import { readFileSync } from 'node:fs';
import { z } from 'zod';

/** Name, version and description come from package.json, so they are only set there. */
export const appInfo = z
  .object({ name: z.string(), version: z.string(), description: z.string().default('') })
  .parse(
    JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')),
  );
