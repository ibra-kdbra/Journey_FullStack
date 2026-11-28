# Hono Drizzle Postgres Template

A small todo API built with Hono, TypeScript, Drizzle ORM and PostgreSQL, run with Bun.

## Requirements

- [Bun](https://bun.sh) 1.x
- Docker (for the bundled PostgreSQL 16) or any PostgreSQL you can reach

## Setup

```bash
bun install
cp .env.example .env
docker compose -f docker/docker-compose.yaml up -d   # PostgreSQL 16 on :5432 (root/root)
bun run db:push                                       # create the tables
bun run dev                                           # http://localhost:3000
```

`.env.example` already matches the credentials in `docker/docker-compose.yaml`. If you use your own
PostgreSQL, edit `DATABASE_URL` in `.env`.

## Scripts

| Script | What it does |
| --- | --- |
| `bun run dev` | Start the server with hot reload (`NODE_ENV=development`) |
| `bun run start` | Start the server for production |
| `bun test` | Run the integration tests (see below) |
| `bun run typecheck` | `tsc --noEmit`, including the specs |
| `bun run lint` / `lint:fix` | Biome check / autofix |
| `bun run db:push` | Push the schema to the database (`drizzle-kit push`, no files written) |
| `bun run db:generate` | Generate a new migration into `migrations/` after a schema change |
| `bun run db:migrate` | Apply the committed migrations |

## API

All responses are JSON: `{ "success": true, "data": ... }` or `{ "success": false, "error": "...", "code": "..." }`.

| Method and path | Description |
| --- | --- |
| `POST /api/todos` | Body `{ "description": "text" }`. Returns `201` with `{ id }`; `400` on invalid input |
| `GET /api/todos` | List all todos |
| `GET /api/todos/:id` | One todo; `400` for a non-numeric id, `404` if it does not exist |

## Tests

The suite applies the committed migrations and **empties the `todos` table**, so it refuses to run
unless the database name in `DATABASE_URL` ends in `_test`:

```bash
docker exec postgres createdb -U root hono_test
DATABASE_URL=postgresql://root:root@localhost:5432/hono_test NODE_ENV=test bun test
```

## Logging

Winston logs to the console and, outside `development`, to `logs/application.log` and
`logs/error.log` (relative to the working directory, git-ignored).
