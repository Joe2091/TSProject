# Adding a database

The template stores data in memory, so everything is lost on restart. This guide replaces
that with PostgreSQL. The same steps work for any other database or for a tool such as
Drizzle or Prisma: only the code inside the repository class changes.

## Where it plugs in

```text
routes ──> service ──> UserRepository (interface)
                              ▲
                              ├── InMemoryUserRepository   what you have now
                              └── PostgresUserRepository   what you add

src/container.ts picks which one is used
```

| File                                            | What you do                              |
| ----------------------------------------------- | ---------------------------------------- |
| `src/config/config.ts`                          | Add the `DATABASE_URL` setting           |
| `src/modules/users/user.repository.postgres.ts` | New file: the same interface, using SQL  |
| `src/container.ts`                              | Connect, and use the new class           |
| `tests/modules/users/user.repository.*.test.ts` | New file: run the existing storage tests |

Routes, services and `src/app.ts` don't change.

## 1. Install the driver and start a database

```bash
npm install pg
```

```bash
npm install --save-dev @types/pg
```

```bash
docker run --detach --name app-db --publish 127.0.0.1:5432:5432 --env POSTGRES_PASSWORD=postgres postgres:18-alpine
```

## 2. Create the table

Save this as `migrations/001_create_users.sql`:

```sql
CREATE TABLE users (
  id         uuid PRIMARY KEY,
  email      text NOT NULL CONSTRAINT users_email_key UNIQUE,
  name       text NOT NULL,
  created_at timestamptz(3) NOT NULL,
  updated_at timestamptz(3) NOT NULL
);

CREATE INDEX users_created_at_id_idx ON users (created_at, id);
```

The unique constraint matters. Two requests can arrive at the same moment, and only the
database can make sure just one of them gets the email.

Apply it:

```bash
docker exec --interactive app-db psql --username postgres --set ON_ERROR_STOP=1 < migrations/001_create_users.sql
```

This is enough to get started. Before you deploy, choose a migration tool that records
which files have run, such as `node-pg-migrate` or the one built into your ORM.

## 3. Add the setting

In `src/config/config.ts`, replace the plug-in comment with:

```ts
DATABASE_URL: z.url(),
```

Add this to `.env.example` and to your `.env`:

```bash
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/postgres
```

It has no default on purpose: the app should refuse to start without a database rather than
quietly lose data.

## 4. Write the repository

Create `src/modules/users/user.repository.postgres.ts`:

```ts
import { DatabaseError, type Pool } from 'pg';
import { emailTaken, type Page, type UserRepository } from './user.repository.ts';
import type { User } from './user.ts';

const columns = 'id, email, name, created_at AS "createdAt", updated_at AS "updatedAt"';

export class PostgresUserRepository implements UserRepository {
  readonly #pool: Pool;

  constructor(pool: Pool) {
    this.#pool = pool;
  }

  async list({ limit, offset }: Page): Promise<{ items: User[]; total: number }> {
    const [page, count] = await Promise.all([
      this.#pool.query<User>(
        `SELECT ${columns} FROM users ORDER BY created_at, id LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.#pool.query<{ total: number }>('SELECT count(*)::int AS total FROM users'),
    ]);
    return { items: page.rows, total: count.rows[0]?.total ?? 0 };
  }

  async findById(id: string): Promise<User | null> {
    const result = await this.#pool.query<User>(
      `SELECT ${columns} FROM users WHERE id = $1`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async insert(user: User): Promise<void> {
    await this.#write(
      `INSERT INTO users (id, email, name, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, user.email, user.name, user.createdAt, user.updatedAt],
    );
  }

  async update(user: User): Promise<boolean> {
    const changed = await this.#write(
      'UPDATE users SET email = $2, name = $3, updated_at = $4 WHERE id = $1',
      [user.id, user.email, user.name, user.updatedAt],
    );
    return changed > 0;
  }

  async delete(id: string): Promise<boolean> {
    return (await this.#write('DELETE FROM users WHERE id = $1', [id])) > 0;
  }

  /** Returns how many rows changed. */
  async #write(sql: string, values: unknown[]): Promise<number> {
    try {
      const result = await this.#pool.query(sql, values);
      return result.rowCount ?? 0;
    } catch (error) {
      if (error instanceof DatabaseError && error.constraint === 'users_email_key') {
        throw emailTaken();
      }
      throw error;
    }
  }
}
```

## 5. Use it in the container

This is the whole of `src/container.ts` afterwards:

```ts
import { Pool } from 'pg';
import type { Config } from './config/config.ts';
import type { ReadinessCheck } from './modules/health/health.routes.ts';
import { PostgresUserRepository } from './modules/users/user.repository.postgres.ts';
import { UserService } from './modules/users/user.service.ts';

export interface Container {
  userService: UserService;
  /** Run by GET /health/ready, keyed by the name shown in the response. */
  readinessChecks: Record<string, ReadinessCheck>;
  /** Releases connections when the app shuts down. */
  close: () => Promise<void>;
}

/** The one place that decides which implementation each part of the app uses. */
export function createContainer(config: Config): Container {
  const pool = new Pool({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
  });
  // Without a listener, losing an idle connection would crash the app.
  // The pool replaces the connection by itself.
  pool.on('error', (error) => {
    console.error('Idle database connection failed:', error.message);
  });

  return {
    userService: new UserService(new PostgresUserRepository(pool)),
    readinessChecks: {
      database: async () => {
        await pool.query('SELECT 1');
      },
    },
    close: () => pool.end(),
  };
}
```

## 6. Test it

`tests/modules/users/user.repository.contract.ts` lists the rules all user storage must
follow. Run those same rules against PostgreSQL by creating
`tests/modules/users/user.repository.postgres.test.ts`:

```ts
import { Pool } from 'pg';
import { afterAll, describe } from 'vitest';
import { PostgresUserRepository } from '../../../src/modules/users/user.repository.postgres.ts';
import { describeUserRepository } from './user.repository.contract.ts';

// Use a separate database: every test empties the users table.
const connectionString = process.env.TEST_DATABASE_URL;

describe.skipIf(!connectionString)('PostgreSQL', () => {
  const pool = new Pool({ connectionString });
  afterAll(() => pool.end());

  describeUserRepository('PostgresUserRepository', async () => {
    await pool.query('TRUNCATE users');
    return new PostgresUserRepository(pool);
  });
});
```

The other tests keep using memory, so they stay fast and need no database. They do load the
settings, so give them a placeholder:

- In `tests/support/test-app.ts`, add `DATABASE_URL: 'postgres://unused'` next to
  `LOG_LEVEL: 'silent'`.
- In `tests/config.test.ts`, pass `DATABASE_URL: 'postgres://unused'` in each `loadConfig`
  call that should succeed, and add it to the expected defaults.

Create the test database and its table:

```bash
docker exec app-db createdb --username postgres app_test
```

```bash
docker exec --interactive app-db psql --username postgres --dbname app_test --set ON_ERROR_STOP=1 < migrations/001_create_users.sql
```

Then run everything:

```bash
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/app_test npm run check
```

Without `TEST_DATABASE_URL`, the PostgreSQL tests are skipped.

## 7. Update CI

In `.github/workflows/ci.yml`, the `check` job needs a database for the storage tests: add a
`postgres` [service container](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers),
apply the migration, and set `TEST_DATABASE_URL`. The `docker` job now needs a reachable
`DATABASE_URL` too, because the app is only ready when its database is.

## Using something other than PostgreSQL

Write `user.repository.<name>.ts` against the same `UserRepository` interface, pick it in
`src/container.ts`, and run the contract tests on it. If they pass, the rest of the app works
unchanged.
