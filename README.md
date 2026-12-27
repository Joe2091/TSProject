# TypeScript Backend Template

A starting point for REST APIs with TypeScript and Node.js. It runs straight away with no
database, and each part can be swapped without rewriting the rest.

**Included:** request validation, consistent error responses, health checks, generated API
docs, security headers, rate limiting, structured logs, clean shutdown, tests, linting, a
Docker image and GitHub Actions checks.

**Left for you to add:** a database ([guide](docs/adding-a-database.md)), login, background
jobs and deployment.

**Contents:**
[Start a new project](#start-a-new-project) ·
[Run it](#run-it) ·
[How it is laid out](#how-it-is-laid-out) ·
[Make the example yours](#make-the-example-yours) ·
[Swap a part](#swap-a-part) ·
[Settings](#settings) ·
[Docker](#docker)

## Start a new project

You need [Node.js](https://nodejs.org) 24 or newer. The examples below call the new project
`my-api`.

### 1. Copy the template

**On GitHub:** press **Use this template → Create a new repository**, name it `my-api`, then
clone it. Your project starts with a clean history.

> The button only appears once this repository is marked as a template: **Settings → General
> → Template repository**. You do that once.

**With the GitHub CLI:**

```bash
gh repo create my-api --template Joe2091/TSProject --private --clone
```

**Without GitHub:**

```bash
git clone --depth 1 https://github.com/Joe2091/TSProject.git my-api
```

Then, inside `my-api`, replace the template's history with your own:

```bash
rm -rf .git && git init --initial-branch=main
```

### 2. Rename it

Run these inside your new project. The name must be lowercase, with no spaces.

```bash
npm pkg set name=my-api version=0.1.0 description="What my API does"
```

```bash
npm install
```

The first command updates `package.json`. The second installs everything and copies the new
name into `package-lock.json`. The code reads its name from `package.json`, so the API docs
page picks it up too.

This is everywhere the project's name appears:

| Where                        | How it changes                                              |
| ---------------------------- | ----------------------------------------------------------- |
| `package.json`               | `npm pkg set`, above                                        |
| `package-lock.json`          | `npm install`, above                                        |
| API docs title               | Automatic, from `package.json`                              |
| `README.md`                  | By hand: change the title and introduction                  |
| Docker image                 | You choose it when you build: `docker build --tag my-api .` |
| GitHub repository and folder | You chose them in step 1                                    |

### 3. Finish up

- [ ] Run `npm run check`. Everything should pass before you change anything.
- [ ] In this README, delete this "Start a new project" section.
- [ ] [Rename or remove the example](#make-the-example-yours) `users` feature.
- [ ] Add a `LICENSE` file if the project will be public.
- [ ] Commit.

### Renaming a project later

Repeat step 2. If you also rename the repository on GitHub, point your copy at the new
address:

```bash
git remote set-url origin https://github.com/YOUR-NAME/NEW-NAME.git
```

## Run it

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run dev
```

The API is at <http://localhost:3000/api/v1/users> and its docs are at
<http://localhost:3000/docs>. The server restarts when you save a file.

| Command                 | What it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `npm run dev`           | Run from source and restart on changes                    |
| `npm run check`         | Everything CI checks: format, lint, types and tests       |
| `npm test`              | Run the tests once (`npm run test:watch` to keep running) |
| `npm run test:coverage` | Run the tests and report what they don't cover            |
| `npm run format`        | Fix formatting                                            |
| `npm run build`         | Compile to `dist/`                                        |
| `npm start`             | Run the compiled version                                  |

## How it is laid out

```text
src/
  server.ts            starts and stops the process
  app.ts               builds the web server and connects routes to URLs
  container.ts         picks the implementation of each part  ← swap things here
  config/config.ts     every setting, checked at startup
  modules/
    health/            /health/live and /health/ready
    users/             the example feature
      user.ts                     what a user is
      user.schemas.ts             what requests and responses look like
      user.routes.ts              HTTP in, HTTP out
      user.service.ts             the rules
      user.repository.ts          what storage must do (an interface)
      user.repository.memory.ts   storage in memory
  shared/              errors and API docs
tests/                 follows the same layout as src/
docs/                  guides
```

A request goes through **routes → service → repository**. The service only knows the
repository's interface, never which database is behind it, and it knows nothing about HTTP.
That is what makes parts swappable, and `npm run lint` fails if a service breaks the rule.

Every error has the same shape. `details` is only there for invalid requests:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request body",
    "requestId": "0d396554-4a9e-452b-ad56-02c1124d9878",
    "details": [{ "path": "/email", "message": "Invalid email address" }]
  }
}
```

To report a problem from a service, throw
`new AppError('not_found', 'PRODUCT_NOT_FOUND', 'Product not found')`. New kinds of error go
in `src/shared/errors.ts`, and TypeScript then asks you for their HTTP status.

## Make the example yours

### Rename `users` to your own feature

This turns `users` into `products`. For another name, change `product`, `Product` and
`PRODUCT` throughout. Run it in Bash or Zsh (on Windows, Git Bash) with your work committed,
so you can undo it.

Rename the folders:

```bash
git mv src/modules/users src/modules/products && git mv tests/modules/users tests/modules/products
```

Rename the files:

```bash
for file in {src,tests}/modules/products/user.*; do git mv "$file" "$(dirname "$file")/product.${file#*/user.}"; done
```

Rename everything inside them, and everywhere that uses them:

```bash
git ls-files src tests | xargs perl -pi -e 's/USER/PRODUCT/g; s/User/Product/g; s/user/product/g'
```

Tidy up and confirm it still works:

```bash
npm run format && npm run check
```

The API is now at `/api/v1/products`. Next, replace `email` and `name` with your own fields:
start in `product.ts`, then `product.schemas.ts`, and let `npm run typecheck` point you to the
rest.

If the plural isn't just an added "s" (`category` → `categories`), run the commands as they
are with `category`, then replace the leftover `categorys` by searching for it.

### Add another feature

This keeps `users` and adds `products` as a copy of it. Copy the folders:

```bash
cp -r src/modules/users src/modules/products && cp -r tests/modules/users tests/modules/products
```

Rename the copied files:

```bash
for file in {src,tests}/modules/products/user.*; do mv "$file" "$(dirname "$file")/product.${file#*/user.}"; done
```

Rename everything inside the copies only:

```bash
find src/modules/products tests/modules/products -type f -exec perl -pi -e 's/USER/PRODUCT/g; s/User/Product/g; s/user/product/g' {} +
```

Then connect it, next to the matching lines for users:

1. Create the service in `src/container.ts` and add it to the `Container` interface.
2. Give it a URL in `src/app.ts`.
3. Add the service to `tests/support/test-app.ts`.

### Remove the example

1. Delete `src/modules/users` and `tests/modules/users`.
2. Delete the lines that mention users in `src/app.ts`, `src/container.ts` and
   `tests/support/test-app.ts`.
3. Run `npm run check`.

## Swap a part

| To change                                  | Edit                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Where data is stored                       | A new repository class, and `src/container.ts`. See [Adding a database](docs/adding-a-database.md)     |
| The web framework                          | `src/app.ts`, `src/shared/` and the `*.routes.ts` files. Services and storage stay as they are         |
| Error format                               | `src/shared/error-handler.ts`                                                                          |
| API docs page                              | `src/shared/api-docs.ts`                                                                               |
| Another service, such as email or payments | Write an interface and a class for it, like the repository, and choose the class in `src/container.ts` |

The two places a database connects are marked in the code. Search for
`DATABASE PLUG-IN POINT`.

## Settings

Settings come from environment variables, or from `.env` on your machine. The app refuses to
start if one is invalid and tells you which. To add one, edit `src/config/config.ts` and
`.env.example`.

| Name             | Default     | Meaning                                                                                                                                   |
| ---------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `HOST`           | `127.0.0.1` | Address to listen on. The Docker image uses `0.0.0.0`                                                                                     |
| `PORT`           | `3000`      | Port to listen on                                                                                                                         |
| `LOG_LEVEL`      | `info`      | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent`                                                                            |
| `LOG_PRETTY`     | `false`     | Readable logs. Development only: production doesn't install the package it needs                                                          |
| `DOCS_ENABLED`   | `false`     | Serve the API docs at `/docs`                                                                                                             |
| `RATE_LIMIT_MAX` | `100`       | Requests allowed per client per minute, counted separately by each running copy                                                           |
| `TRUST_PROXY`    | not set     | Addresses of your proxy or load balancer, such as `10.0.0.0/8`. Set this when you deploy behind one, or all visitors share one rate limit |

## Docker

```bash
docker build --tag my-api .
```

```bash
docker run --rm --publish 3000:3000 my-api
```

Point your platform's liveness check at `/health/live` and its readiness check at
`/health/ready`.

## Good to know

- TypeScript stays on version 6 until the linter, `typescript-eslint`, supports version 7.
- In development, Node.js runs the `.ts` files directly. That is why imports end in `.ts` and
  why features that need compiling, such as `enum`, are turned off.
