# Journey_FullStack: `Beth_template` branch

This branch holds two small, independent HTMX demo projects. They share no code.

| Project | Stack | Folder |
| --- | --- | --- |
| BETH template | Bun, Elysia, Turso (libSQL), HTMX, Lucia auth, Drizzle, Tailwind | [`Beth_Template/`](./Beth_Template) |
| Fast-HTMX | Python, FastAPI, SQLAlchemy (SQLite), Jinja2, HTMX | [`HTMX_Fast_Api/`](./HTMX_Fast_Api) |

## Beth_Template

Requires [Bun](https://bun.sh) and a [Turso](https://turso.tech) database (or any libSQL URL).

```bash
cd Beth_Template
cp .env.example .env     # then fill in the values below
bun install
bun run db:migrate       # create the tables
bun run start            # Tailwind watcher + dev server on http://localhost:3000
```

Environment variables (`.env`):

| Variable | Purpose |
| --- | --- |
| `TURSO_DB_URL` | libSQL database URL (required) |
| `TURSO_DB_AUTH_TOKEN` | Turso auth token (required for remote databases) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth login (optional) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google OAuth login (optional) |
| `NODE_ENV` | set to `production` to mark session cookies `Secure` |

Checks: `bun run typecheck` and `bun test` (the tests use an in-memory database and need no secrets).

## HTMX_Fast_Api

Requires Python 3.8+.

```bash
cd HTMX_Fast_Api
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python3 -m uvicorn main:app --reload    # http://localhost:8000
```

Optional environment variable: `SQLALCHEMY_DATABASE_URL` (default `sqlite:///./sql_app.db`).

Docker, and the project layout, are described in [`HTMX_Fast_Api/README.md`](./HTMX_Fast_Api/README.md).

Checks: `pip install -r requirements-dev.txt && python -m pytest`.

## CI

`.github/workflows/ci.yml` runs both projects' checks on every push and pull request to this branch.
