# Solid.js Web Application UI

This is the UI for the Solid.js Flask web application emplate.
It is based on [daisyui](https://daisyui.com/) and [tailwindcss](https://tailwindcss.com/).
For other dependencies, see the `package.json` file.

## Installation

To run the frontend server, simply run the following commands:

```bash
cd ui/
make deps
make server
```

## End-to-end tests

`cypress/e2e` holds four specs: `home_page`, `authentication`, `admin` and
`locale`. They drive a real browser against the built UI and a real API. The
specs select elements only through `data-cy` attributes set in `src/` (see
`cypress/support/commands.js` for the helpers), and contain no fixed waits:
every step is a retried assertion.

The API runs with `MY_SOLID_APP_CONFIG=e2e` (`E2EConfig` in
`api/app/config.py`): a SQLite file, mail tasks run in-process and are not sent,
rate limiting off, CSRF protection on. No MySQL, Redis or SMTP server is needed.
Before every test the `resetDatabase` task in `cypress.config.js` runs
`api/scripts/add_fixtures.py` with that config, which recreates the tables and
inserts the fixture admin `admin@test.nl` / `admin`. It always selects the e2e
config, so it can not wipe a development database.

To run them locally, from `solid-flask-web-app/`:

```bash
# API (a Python environment with api/requirements.txt installed)
cd api
export MY_SOLID_APP_CONFIG=e2e
flask --app server run --port 5000      # or: make server_e2e

# UI, in a second terminal: build and serve it on :5173 (proxies /api to :5000)
cd ui
npm ci            # downloads the Cypress binary from download.cypress.io
npm run build
npx vite preview --host 127.0.0.1 --port 5173 --strictPort

# Cypress, in a third terminal
cd ui
E2E_API_PYTHON=python npm run test:e2e  # headless; `make cypress` opens the app
```

`E2E_API_PYTHON` (default `python`) is the interpreter the reset task uses, and
`E2E_API_DIR` (default `../api`) points at the API checkout. The base URL is
`http://127.0.0.1:5173`; override it with `CYPRESS_BASE_URL`.

CI runs the same steps in `.github/workflows/e2e-solid-flask-web-app.yml`
whenever `solid-flask-web-app/**` changes. It is a separate workflow rather than
a `test` check in `ci.yml`'s matrix, because a matrix job installs and runs one
project and this suite needs two servers; `.github/projects.json` therefore keeps
`test: false` for this project.

## Versions

- Node 22 (see `.nvmrc` and the `engines` field in `package.json`; the Dockerfile and CI use the same major)
- For the rest see `package.json`
