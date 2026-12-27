#!/usr/bin/env node
/**
 * Asks whether a deliberately held dependency can be un-held yet.
 *
 * A hold with a written clearing condition and nothing checking it has one
 * default outcome: it stays held forever and quietly becomes "how this repo
 * is". `dependabot.yml` ignore rules stop the weekly red PR, which is correct,
 * but they also stop the only signal that anyone was still watching.
 *
 * This script is that signal. It exits 0 while a hold is still justified and
 * exits 1 when one looks clearable — a failure here means "go do the upgrade",
 * not "something broke". Run weekly from hygiene.yml.
 *
 * Holds live in HOLDS below. Removing a hold means deleting its entry here,
 * its `ignore` rule in dependabot.yml, and its row in
 * docs/ENGINEERING.md#known-open-work — all three, or the next person
 * rediscovers the constraint from a CI log.
 */

import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { pathToFileURL } from 'node:url'

const run = promisify(execFile)

/** `npm view <spec> <field> --json`, or null when npm has nothing to say. */
async function npmView(spec, field) {
  try {
    const { stdout } = await run('npm', ['view', spec, field, '--json'], { timeout: 60_000 })
    return stdout.trim() ? JSON.parse(stdout) : null
  } catch (err) {
    console.error(`  ! npm view ${spec} ${field} failed: ${err.shortMessage ?? err.message}`)
    return null
  }
}

/**
 * Reads one file out of a published package tarball.
 *
 * `npm view` only sees package.json fields, and some clearing conditions are
 * facts about a dependency's *source*, not its metadata. Checking the metadata
 * instead is how a hold ends up watched by a proxy that can go green while the
 * thing it stands for is unchanged.
 */
async function npmPackFile(spec, fileInPackage) {
  let dir
  try {
    dir = await mkdtemp(join(tmpdir(), 'holds-'))
    const { stdout } = await run('npm', ['pack', spec, '--pack-destination', dir, '--json'], {
      timeout: 180_000,
    })
    const filename = JSON.parse(stdout)?.[0]?.filename
    if (!filename) return null
    const { stdout: text } = await run(
      'tar',
      ['-xzOf', join(dir, filename), `package/${fileInPackage}`],
      { timeout: 60_000, maxBuffer: 64 * 1024 * 1024 },
    )
    return text
  } catch (err) {
    console.error(`  ! could not read ${fileInPackage} from ${spec}: ${err.shortMessage ?? err.message}`)
    return null
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true })
  }
}

const major = (v) => parseInt(String(v).split('.')[0], 10)
const minor = (v) => parseInt(String(v).split('.')[1] ?? '0', 10)

/** Does a semver range string mention the given major at all? */
const rangeAdmitsMajor = (range, m) => new RegExp(`(^|[^\\d.])${m}\\.`).test(String(range ?? ''))

const HOLDS = [
  {
    name: 'typescript held at ^6',
    covers: ['typescript'],
    projects: [
      'nestjs-s.o.l.i.d',
      'vue3-clean-architecture',
      'angular-s.o.l.i.d-advanced',
      'API_s.o.l.i.d_TS',
      'solid-flask-web-app/ui',
      'nuxt-clean-architecture',
      'astro-starter',
      'react-s.o.l.i.d',
      'nodejs-s.o.l.i.d',
      'learning-doc',
      'next-prisma-starter',
    ],
    why:
      'TS 7.0 removed the programmatic compiler API that the Nest CLI, vue-tsc and ts-node all need. ' +
      'Angular is a second, independent constraint: @angular/compiler-cli@22 declares a ' +
      'typescript >=6.0 <6.1 peer range. solid-flask-web-app/ui is a third and unrelated one: its ' +
      'source is TS 7 clean - tsc 7.0.2 reports zero errors over all 42 files - but ' +
      'typescript-eslint 8.69 peers >=4.8.4 <6.1.0, so TS 7 would cost it the linter. That leg ' +
      'clears when typescript-eslint ships TS 7 support, which is the same upstream wait as #1430. ' +
      'nuxt-clean-architecture is held for that same linter reason (#1649). ' +
      'astro-starter is held because `astro check` refuses TypeScript 7, and react-s.o.l.i.d for ' +
      'the typescript-eslint peer range again (#1760, #1802), as is nodejs-s.o.l.i.d (#1881). ' +
      'learning-doc is held because its new `vue-tsc` typecheck cannot load TypeScript 7 (#1962). ' +
      'next-prisma-starter is held because eslint-config-next 16.5 peers typescript >=4.8.4 <6.1.0 (#2459).',
    clearsWhen: 'TS 7.1+ restores the compiler API AND @angular/compiler-cli widens its peer range.',
    async check() {
      const latestTs = await npmView('typescript@latest', 'version')
      const ngPeers = await npmView('@angular/compiler-cli@latest', 'peerDependencies')
      const ngRange = ngPeers?.typescript ?? null

      const notes = [`typescript@latest = ${latestTs ?? 'unknown'}`]
      notes.push(`@angular/compiler-cli@latest peer typescript = ${ngRange ?? 'unknown'}`)

      if (!latestTs || !ngRange) {
        notes.push('could not resolve both facts — treating the hold as still justified')
        return { clearable: false, notes }
      }

      // The API restoration is a 7.1+ question; 7.0 is the release that removed it.
      const tsRestored = major(latestTs) > 7 || (major(latestTs) === 7 && minor(latestTs) >= 1)
      // Angular has widened if its declared range mentions a 7.x ceiling or floor at all.
      const angularWidened = /(^|[^\d])7\./.test(ngRange)

      notes.push(`compiler API plausibly restored: ${tsRestored ? 'yes' : 'no'}`)
      notes.push(`Angular peer range admits 7.x: ${angularWidened ? 'yes' : 'no'}`)

      return { clearable: tsRestored && angularWidened, notes }
    },
  },

  {
    name: 'prisma held at 7 (next-prisma-starter, nestjs-s.o.l.i.d)',
    covers: ['prisma', '@prisma/*'],
    projects: ['next-prisma-starter', 'nestjs-s.o.l.i.d'],
    why:
      'The Prisma 8 CLI has no `prisma generate`; it replaces the generated client with ' +
      '`prisma contract emit`. Both projects run `prisma generate` before building and import ' +
      'the generated client, and @prisma/client and the driver adapters have no stable 8 ' +
      'release to pair with the CLI (#2569, #2572).',
    clearsWhen:
      '@prisma/client, @prisma/adapter-pg and @prisma/adapter-better-sqlite3 all ship a stable 8. ' +
      'Lifting it is still a code migration, not a version bump.',
    async check() {
      const notes = [`prisma@latest = ${(await npmView('prisma@latest', 'version')) ?? 'unknown'}`]
      let clearable = true
      for (const pkg of ['@prisma/client', '@prisma/adapter-pg', '@prisma/adapter-better-sqlite3']) {
        const latest = await npmView(`${pkg}@latest`, 'version')
        notes.push(`${pkg}@latest = ${latest ?? 'unknown'}`)
        if (!latest || major(latest) < 8) clearable = false
      }
      return { clearable, notes }
    },
  },

  {
    name: 'ts-loader held at ^9 (nestjs-s.o.l.i.d)',
    covers: ['ts-loader'],
    projects: ['nestjs-s.o.l.i.d'],
    why:
      '@nestjs/cli peers ts-loader ^9.5.4, so npm ci fails with ERESOLVE under ts-loader 10. ' +
      'ts-loader 10 also needs TypeScript >=7.1.2, and this project is held at 6 (#2572).',
    clearsWhen: '@nestjs/cli widens its ts-loader peer range to admit 10.x.',
    async check() {
      const range = (await npmView('@nestjs/cli@latest', 'peerDependencies'))?.['ts-loader'] ?? null
      const notes = [
        `ts-loader@latest = ${(await npmView('ts-loader@latest', 'version')) ?? 'unknown'}`,
        `@nestjs/cli@latest peer ts-loader = ${range ?? 'unknown'}`,
      ]
      if (!range) {
        notes.push('could not read the peer range - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const widened = rangeAdmitsMajor(range, 10)
      notes.push(`@nestjs/cli admits ts-loader 10.x: ${widened ? 'yes' : 'no'}`)
      return { clearable: widened, notes }
    },
  },

  {
    name: 'mjml held at ^4 (sveltekit)',
    covers: ['mjml'],
    projects: ['sveltekit'],
    why:
      'sailkit is the only consumer of mjml here - the project imports it nowhere itself - ' +
      'and sailkit peers mjml ^4.0.0. This is purely sailkit\'s range to widen.',
    clearsWhen: 'sailkit widens its mjml peer range to admit 5.x.',
    async check() {
      const peers = await npmView('sailkit@latest', 'peerDependencies')
      const range = peers?.mjml ?? null
      const latestMjml = await npmView('mjml@latest', 'version')
      const notes = [
        `mjml@latest = ${latestMjml ?? 'unknown'}`,
        `sailkit@latest peer mjml = ${range ?? 'unknown'}`,
      ]
      if (!range) {
        notes.push('could not read sailkit\'s peer range - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const widened = rangeAdmitsMajor(range, 5)
      notes.push(`sailkit admits mjml 5.x: ${widened ? 'yes' : 'no'}`)
      return { clearable: widened, notes }
    },
  },

  {
    name: 'SvelteKit held at 2 (sveltekit)',
    covers: ['@sveltejs/kit', '@sveltejs/adapter-auto'],
    projects: ['sveltekit'],
    why:
      'Kit 3 and adapter-auto 8 each require the other, and runed (through bits-ui and ' +
      'friends) and sailkit both peer @sveltejs/kit ^2, so npm ci refuses the upgrade ' +
      '(closed as #1586 and #1583).',
    clearsWhen: 'runed and sailkit both widen their @sveltejs/kit peer range to admit 3.x.',
    async check() {
      const notes = [`@sveltejs/kit@latest = ${(await npmView('@sveltejs/kit@latest', 'version')) ?? 'unknown'}`]
      let clearable = true
      for (const pkg of ['runed', 'sailkit']) {
        const range = (await npmView(`${pkg}@latest`, 'peerDependencies'))?.['@sveltejs/kit'] ?? null
        const admits = range ? rangeAdmitsMajor(range, 3) : false
        notes.push(`${pkg}@latest peer @sveltejs/kit = ${range ?? 'unknown'} (admits 3.x: ${admits ? 'yes' : 'no'})`)
        if (!admits) clearable = false
      }
      return { clearable, notes }
    },
  },

  {
    name: 'jasmine held at 5.x (angular)',
    covers: ['jasmine-core', '@types/jasmine'],
    projects: ['angular-s.o.l.i.d-advanced'],
    why:
      'jasmine 6 made its env methods non-writable. zone.js\'s patchJasmine patches them by ' +
      'plain assignment - `jasmineEnv[methodName] = ...` - so the suite dies at load with ' +
      '"Cannot assign to read only property \'describe\'" before a single spec runs (issue #1407).',
    clearsWhen:
      'zone.js stops assigning onto the object jasmine.getEnv() returns - by using ' +
      'Object.defineProperty, or by patching somewhere else entirely.',
    async check() {
      const latestZone = await npmView('zone.js@latest', 'version')
      const latestJasmine = await npmView('jasmine-core@latest', 'version')
      const notes = [
        `zone.js@latest = ${latestZone ?? 'unknown'}`,
        `jasmine-core@latest = ${latestJasmine ?? 'unknown'} (held at 5.13.0)`,
      ]

      // Read the patch itself rather than zone.js's version number. The previous
      // form of this check asked whether zone.js had released past 0.16.2 and
      // called the hold clearable when it had. 0.16.3 duly shipped, this check
      // duly went green, and the Karma suite still died on the identical error:
      // the release had nothing to do with jasmine. A version watermark is not
      // the condition - the assignment is.
      const src = await npmPackFile('zone.js@latest', 'fesm2015/zone-testing.js')
      if (!src) {
        notes.push('could not read zone-testing.js - treating the hold as still justified')
        return { clearable: false, notes }
      }

      const start = src.indexOf('function patchJasmine')
      if (start === -1) {
        notes.push('patchJasmine not found in zone-testing.js - shape changed, check by hand')
        return { clearable: false, notes }
      }
      // Stop at the next bundled lib so `clock[methodName] =` and the jest/mocha
      // patches further down the same file cannot answer for jasmine.
      const nextLib = src.indexOf('// packages/zone.js/lib/', start + 1)
      const region = src.slice(start, nextLib === -1 ? start + 12_000 : nextLib)

      const envVar = region.match(/(?:const|let|var)\s+(\w+)\s*=\s*jasmine\.getEnv\(\)/)?.[1]
      if (!envVar) {
        notes.push('could not find where patchJasmine binds jasmine.getEnv() - check by hand')
        return { clearable: false, notes }
      }

      const assigns = new RegExp(`${envVar}\\[methodName\\]\\s*=[^=]`).test(region)
      notes.push(`patchJasmine assigns onto ${envVar}[methodName]: ${assigns ? 'yes' : 'no'}`)
      if (assigns) return { clearable: false, notes }

      notes.push('assignment is gone - run the Karma suite on jasmine 7 before lifting the hold')
      return { clearable: true, notes }
    },
  },

  {
    name: 'Solid 2 held (solid-flask-web-app/ui)',
    covers: ['solid-js', '@solidjs/router', '@solid-primitives/i18n'],
    projects: ['solid-flask-web-app/ui'],
    why:
      '@modular-forms/solid@0.25.1 (latest) peers solid-js ^1.3.1, so solid-js 2 makes npm ci fail ' +
      'with ERESOLVE (#2154). @solidjs/router 2 and @solid-primitives/i18n 3 are the Solid 2 ' +
      'releases of the surrounding ecosystem and move with it.',
    clearsWhen: '@modular-forms/solid publishes a release whose solid-js peer range admits 2.x.',
    async check() {
      const peers = await npmView('@modular-forms/solid@latest', 'peerDependencies')
      const range = peers?.['solid-js'] ?? null
      const latest = await npmView('@modular-forms/solid@latest', 'version')
      const notes = [
        `@modular-forms/solid@latest = ${latest ?? 'unknown'}`,
        `@modular-forms/solid@latest peer solid-js = ${range ?? 'unknown'}`,
      ]
      if (!range) {
        notes.push('could not read the peer range - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const widened = rangeAdmitsMajor(range, 2)
      notes.push(`@modular-forms/solid admits solid-js 2.x: ${widened ? 'yes' : 'no'}`)
      return { clearable: widened, notes }
    },
  },

  {
    name: 'compose image majors held (stateful services)',
    covers: ['*', 'mariadb', 'quay.io/coreos/etcd', 'coreos/etcd', 'milvusdb/milvus', 'zilliz/attu'],
    projects: ['solid-flask-web-app', 'RAG-streamlit/deployment', 'Hono-Postgres', 'hospital-management'],
    why:
      'The compose stacks run stateful services (Postgres, MariaDB, Milvus/etcd, Redis) and CI ' +
      'never brings them up. A major image bump can need a data migration: Postgres cannot ' +
      'start on an older major\'s data directory without a dump and restore. Dependabot ' +
      'proposed every major at once in #2339. Majors are planned migrations, done by hand. ' +
      'Some minor lines are held for the same reason (#2381): MariaDB stays on the 11.4 LTS ' +
      'line, etcd must be upgraded one minor at a time, and Milvus 2.6 (with Attu) is an ' +
      'architecture release.',
    clearsWhen:
      'never on its own: this is a policy hold. Lift it only if these stacks get CI that ' +
      'starts them against persisted data.',
    async check() {
      const { readFile } = await import('node:fs/promises')
      const files = [
        '../../solid-flask-web-app/docker-compose.dev.yml',
        '../../solid-flask-web-app/docker-compose.prod.yml',
        '../../solid-flask-web-app/docker-compose.staging.yml',
        '../../RAG-streamlit/deployment/docker-compose.yml',
        '../../Hono-Postgres/docker/docker-compose.yaml',
        '../../hospital-management/docker-compose.yml',
      ]
      const images = new Set()
      for (const f of files) {
        try {
          const text = await readFile(new URL(f, import.meta.url), 'utf8')
          for (const m of text.matchAll(/^\s*image:\s*(\S+)/gm)) {
            if (!m[1].startsWith('$')) images.add(m[1])
          }
        } catch {
          // a stack that moved or was removed is reported by check-manifest
        }
      }
      return {
        clearable: false,
        notes: [`pinned third-party images: ${[...images].sort().join(', ') || 'none found'}`],
      }
    },
  },

  {
    name: 'node base image held at 22 (solid-flask-web-app/ui)',
    covers: ['node'],
    projects: ['solid-flask-web-app/ui'],
    why:
      'The UI Dockerfile must run the Node the project is tested on, node: "22" in ' +
      '.github/projects.json (aligned across README, engines and Dockerfile in #2373). ' +
      'Dependabot proposed node:26-slim (#2380).',
    clearsWhen: 'the manifest moves solid-flask-web-app/ui past Node 22.',
    async check() {
      const { readFile } = await import('node:fs/promises')
      const manifest = JSON.parse(await readFile(new URL('../projects.json', import.meta.url), 'utf8'))
      const v = manifest.projects.find((e) => e.path === 'solid-flask-web-app/ui')?.node ?? null
      const notes = [`solid-flask-web-app/ui node = ${v ?? 'unknown'}`]
      if (!v) {
        notes.push('could not read the project from the manifest - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const moved = major(v) > 22
      notes.push(`manifest has moved past Node 22: ${moved ? 'yes' : 'no'}`)
      return { clearable: moved, notes }
    },
  },

  {
    name: 'python base image held at 3.13 (solid-flask-web-app/api)',
    covers: ['python'],
    projects: ['solid-flask-web-app/api'],
    why:
      'The API Dockerfiles (Dockerfile.api, Dockerfile.tasks) must run the Python the project ' +
      'is tested on, python: "3.13" in .github/projects.json (aligned in #2329). Dependabot ' +
      'proposed python:3.15-bookworm (#2417).',
    clearsWhen: 'the manifest moves solid-flask-web-app/api past Python 3.13.',
    async check() {
      const { readFile } = await import('node:fs/promises')
      const manifest = JSON.parse(await readFile(new URL('../projects.json', import.meta.url), 'utf8'))
      const v = manifest.projects.find((e) => e.path === 'solid-flask-web-app/api')?.python ?? null
      const notes = [`solid-flask-web-app/api python = ${v ?? 'unknown'}`]
      if (!v) {
        notes.push('could not read the project from the manifest - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const moved = major(v) > 3 || (major(v) === 3 && minor(v) > 13)
      notes.push(`manifest has moved past Python 3.13: ${moved ? 'yes' : 'no'}`)
      return { clearable: moved, notes }
    },
  },

  {
    name: 'python base image held at 3.12 (RAG-streamlit backend/frontend)',
    covers: ['python'],
    projects: ['RAG-streamlit/backend', 'RAG-streamlit/frontend'],
    why:
      'The RAG Dockerfiles must run the Python the projects are tested on, which is ' +
      'python: "3.12" in .github/projects.json. Dependabot proposed python:3.15-slim for the ' +
      'frontend (#2214), undoing #1927. The image follows the manifest, not the other way round.',
    clearsWhen: 'the manifest moves RAG-streamlit/backend and RAG-streamlit/frontend past Python 3.12.',
    async check() {
      const { readFile } = await import('node:fs/promises')
      const url = new URL('../projects.json', import.meta.url)
      const manifest = JSON.parse(await readFile(url, 'utf8'))
      const wanted = ['RAG-streamlit/backend', 'RAG-streamlit/frontend']
      const versions = wanted.map((p) => manifest.projects.find((e) => e.path === p)?.python ?? null)
      const notes = wanted.map((p, i) => `${p} python = ${versions[i] ?? 'unknown'}`)
      if (versions.some((v) => !v)) {
        notes.push('could not read both projects from the manifest - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const moved = versions.every((v) => major(v) > 3 || (major(v) === 3 && minor(v) > 12))
      notes.push(`manifest has moved past 3.12: ${moved ? 'yes' : 'no'}`)
      return { clearable: moved, notes }
    },
  },

  {
    name: '@babel/* majors held at 7 (rn_clean_architecture)',
    covers: ['@babel/*'],
    projects: ['rn_clean_architecture'],
    why:
      '@react-native/babel-preset peers @babel/core as "*" - permissive enough that the ' +
      'resolver sees no conflict - while depending on ^7.25.2 internally. Bumping the ' +
      'project to @babel/core 8 gets two Babels rather than an upgrade (issue #1296).',
    clearsWhen: '@react-native/babel-preset depends on @babel/core 8.x.',
    async check() {
      const deps = await npmView('@react-native/babel-preset@latest', 'dependencies')
      const range = deps?.['@babel/core'] ?? null
      const latestBabel = await npmView('@babel/core@latest', 'version')
      const notes = [
        `@babel/core@latest = ${latestBabel ?? 'unknown'}`,
        `@react-native/babel-preset@latest dep @babel/core = ${range ?? 'unknown'}`,
      ]
      if (!range) {
        notes.push('could not read the preset\'s dependency - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const moved = rangeAdmitsMajor(range, 8)
      notes.push(`preset depends on @babel/core 8.x: ${moved ? 'yes' : 'no'}`)
      return { clearable: moved, notes }
    },
  },

  {
    name: 'jest held at 29 (rn_clean_architecture)',
    covers: ['jest', 'jest-environment-node', 'babel-jest'],
    projects: ['rn_clean_architecture'],
    why:
      '@react-native/jest-preset 0.87 is a jest 29 preset: it depends on babel-jest ^29.7.0, ' +
      'jest-environment-node ^29.7.0 and @jest/create-cache-key-function ^29.7.0. Moving the ' +
      'project to jest 30 while the preset pins 29 splits the test stack (issue #1296).',
    clearsWhen: '@react-native/jest-preset depends on the 30.x jest packages.',
    async check() {
      const deps = await npmView('@react-native/jest-preset@latest', 'dependencies')
      const range = deps?.['jest-environment-node'] ?? null
      const latestJest = await npmView('jest@latest', 'version')
      const notes = [
        `jest@latest = ${latestJest ?? 'unknown'}`,
        `@react-native/jest-preset@latest dep jest-environment-node = ${range ?? 'unknown'}`,
      ]
      if (!range) {
        notes.push('could not read the preset\'s dependency - treating the hold as still justified')
        return { clearable: false, notes }
      }
      const moved = rangeAdmitsMajor(range, 30)
      notes.push(`preset depends on jest 30.x: ${moved ? 'yes' : 'no'}`)
      return { clearable: moved, notes }
    },
  },
]

/**
 * Exported so check-manifest.mjs can assert that every semver-major `ignore`
 * rule in dependabot.yml is covered by an entry here. Importing must not fire
 * the network checks, hence the run-as-main guard at the bottom.
 */
export { HOLDS }

async function main() {
  console.log(`Checking ${HOLDS.length} dependency hold(s).\n`)

  let clearable = 0
  for (const hold of HOLDS) {
    console.log(`── ${hold.name}`)
    console.log(`   projects: ${hold.projects.join(', ')}`)
    console.log(`   clears when: ${hold.clearsWhen}`)
    const result = await hold.check()
    for (const note of result.notes) console.log(`   · ${note}`)
    if (result.clearable) {
      clearable++
      console.log(`   >> CLEARABLE — this hold looks liftable. Verify by building the projects, then remove:`)
      console.log(`      - the ignore rule in .github/dependabot.yml`)
      console.log(`      - the entry in this script`)
      console.log(`      - the row in docs/ENGINEERING.md#known-open-work`)
    } else {
      console.log(`   -> still justified`)
    }
    console.log()
  }

  if (clearable) {
    console.error(`${clearable} hold(s) look clearable. That is the point of this job — not a breakage.`)
    process.exit(1)
  }

  console.log(`All ${HOLDS.length} holds still justified.`)
}

// Run only when invoked directly, so importing HOLDS costs no network calls.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
