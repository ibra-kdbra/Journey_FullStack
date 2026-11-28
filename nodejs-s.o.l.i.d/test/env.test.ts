// EnvConfig must not require a .env file: deployments that set the variables
// directly have none.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

describe('EnvConfig without a .env file', () => {
    it('loads from the process environment', () => {
        const cwd = mkdtempSync(path.join(tmpdir(), 'envcfg-'))
        try {
            const res = spawnSync(
                process.execPath,
                ['--import', pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href, '-e',
                 `import(${JSON.stringify(path.resolve('src/helpers/EnvConfig.ts'))}).then(m => console.log((m.default.default ?? m.default).host))`],
                {
                    cwd,
                    encoding: 'utf8',
                    env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: 's', DATABASE_HOST: 'db.example', NODE_PATH: path.resolve('node_modules') },
                },
            )
            assert.equal(res.status, 0, res.stderr)
            assert.equal(res.stdout.trim(), 'db.example')
        } finally {
            rmSync(cwd, { recursive: true, force: true })
        }
    })
})
