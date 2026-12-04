import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { defineConfig } from 'cypress'

// The API is expected to run with MY_SOLID_APP_CONFIG=e2e (SQLite, no Redis or
// SMTP needed, see api/app/config.py). The reset below always selects that same
// config, so the suite can never wipe a development MySQL database.
const apiDir = process.env.E2E_API_DIR ?? '../api'
const apiPython = process.env.E2E_API_PYTHON ?? 'python'

export default defineConfig({
  e2e: {
    baseUrl: 'http://127.0.0.1:5173',
    setupNodeEvents(on) {
      on('task', {
        // Drops and recreates every table, then inserts the fixture admin
        // (admin@test.nl / admin), exactly what `make fixtures` does for dev.
        resetDatabase() {
          execFileSync(apiPython, ['scripts/add_fixtures.py'], {
            cwd: apiDir,
            env: {
              ...process.env,
              MY_SOLID_APP_CONFIG: 'e2e',
              // scripts/ is sys.path[0], so `app` is found only if the package
              // is installed (`pip install -e .`); this makes it work without.
              PYTHONPATH: [apiDir, process.env.PYTHONPATH]
                .filter(Boolean)
                .join(path.delimiter),
            },
            stdio: 'inherit',
          })
          return null
        },
      })
    },
  },
})
