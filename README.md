<div align="center">

# Journey FullStack

**One set of architectural ideas, worked through in many framework cultures.**

[![CI](https://github.com/ibra-kdbra/Journey_FullStack/actions/workflows/ci.yml/badge.svg)](https://github.com/ibra-kdbra/Journey_FullStack/actions/workflows/ci.yml)
[![Hygiene](https://github.com/ibra-kdbra/Journey_FullStack/actions/workflows/hygiene.yml/badge.svg)](https://github.com/ibra-kdbra/Journey_FullStack/actions/workflows/hygiene.yml)

[Engineering Atlas](learning-doc/content/atlas/) ·
[Architecture](ARCHITECTURE.md) ·
[The Development Way](docs/ENGINEERING.md) ·
[Design System](DESIGN.md) ·
[Decisions](docs/decisions/)

</div>

---

## What this is

A **polyrepo living in one repository**: independent applications across
several ecosystems, with no workspace file and no shared `node_modules`. That
independence is deliberate — it is what makes the comparison possible.

Most architectural advice is framework-shaped. "Use a repository pattern" means
something different in NestJS, where a DI container makes it nearly free, than in
Express, where you wire it by hand, than in Flask, where nothing checks that your
implementation matches the contract. The only way to see which parts of the advice
are essential and which are framework folklore is to build the same thing several
ways and read them side by side.

**Where they land differently, the difference is the lesson.**

## Start here

| If you want… | Read |
|:---|:---|
| The clearest worked refactor toward Clean Architecture | [`nuxt-clean-architecture`](nuxt-clean-architecture/) |
| The most literal layer map | [`rn_clean_architecture`](rn_clean_architecture/) |
| SOLID with no framework helping you | [`nodejs-s.o.l.i.d`](nodejs-s.o.l.i.d/) |
| SOLID where the framework does help | [`nestjs-s.o.l.i.d`](nestjs-s.o.l.i.d/) |
| A domain with real business rules | [`API_s.o.l.i.d_TS`](API_s.o.l.i.d_TS/) |
| Service decomposition across deployables | [`hospital-management`](hospital-management/) |

Each project has an [Atlas entry](learning-doc/content/atlas/) answering the same
five questions: what problem shape it is for, what its layer map actually looks
like, which idea it demonstrates most clearly, what it deliberately does not do,
and how to run it.

---

## The projects

Status is `reference` when the code delivers what the name claims, and
`in progress` when it does not yet. That distinction is enforced, not decorative —
see [`.github/projects.json`](.github/projects.json).

### Clean Architecture

| Project | Stack | Demonstrates | Status |
|:---|:---|:---|:---|
| [`nuxt-clean-architecture`](nuxt-clean-architecture/) | Nuxt 3, Vitest | A six-stage refactor from naive component to use case behind a repository interface, each stage its own Nuxt layer | reference |
| [`rn_clean_architecture`](rn_clean_architecture/) | React Native, TypeScript | `domain` / `data` / `presentation` / `di` / `common` as sibling directories | reference |
| [`nestjs-s.o.l.i.d`](nestjs-s.o.l.i.d/) | NestJS, Prisma, PostgreSQL | Modules named after the principle each demonstrates, on a framework where inversion is the default | reference |
| [`next-prisma-starter`](next-prisma-starter/) | Next.js 16, Prisma, RTK | What you get when a generated data layer becomes the domain model — the baseline the layered projects argue against | reference |
| [`vue3-clean-architecture`](vue3-clean-architecture/) | Vue 3, Vite, Pinia, Vitest | A lending library with the domain/ports/use-case split in a plain SPA, no meta-framework; 42 unit tests | reference |

### SOLID principles

| Project | Stack | Demonstrates | Status |
|:---|:---|:---|:---|
| [`nodejs-s.o.l.i.d`](nodejs-s.o.l.i.d/) | Node.js, Express, Sequelize | Open/Closed via a real export handler; in-memory repositories beside the real ones | reference |
| [`API_s.o.l.i.d_TS`](API_s.o.l.i.d_TS/) | Node.js, TypeORM, Tsyringe | Feature modules with `dtos` / `repositories` / `useCases` / `infra`, over a domain with genuine invariants | reference |
| [`react-s.o.l.i.d`](react-s.o.l.i.d/) | React 19, TanStack Query | Each principle as a paired demo — the violating version beside the conforming one | reference |
| [`angular-s.o.l.i.d-advanced`](angular-s.o.l.i.d-advanced/) | Angular 22, RxJS | Where DI is free, Interface Segregation becomes the expensive principle | reference |
| [`vue.js-s.o.l.i.d`](vue.js-s.o.l.i.d/) | Vue, Vite | The smallest treatment here — the right first read | reference |
| [`solid-flask-web-app`](solid-flask-web-app/) | Python, Flask, Docker, Nginx | What SOLID costs without a compiler; three compose topologies; [`api/`](solid-flask-web-app/api/) is the Flask service (75 tests) and [`ui/`](solid-flask-web-app/ui/) a separate Vite frontend | reference |

### Edge & modern runtimes

| Project | Stack | Demonstrates | Status |
|:---|:---|:---|:---|
| [`Hono-Postgres`](Hono-Postgres/) | Hono, Bun, Drizzle | No build step, so no abstraction can hide; feature colocation over technical layering | reference |
| [`sveltekit`](sveltekit/) | Svelte 5, Drizzle, Turso, R2 | A boundary the compiler enforces (`$lib/server`) beats one you agree to | reference |

### Distributed systems

| Project | Stack | Demonstrates | Status |
|:---|:---|:---|:---|
| [`hospital-management`](hospital-management/) | Java, Spring Boot, Eureka | One clinical domain across services, each with a hexagonal core and a `web/mapper` keeping DTOs out of it | in progress |

### AI & retrieval

| Project | Stack | Demonstrates | Status |
|:---|:---|:---|:---|
| [`RAG-streamlit`](RAG-streamlit/) | Python, Streamlit, Poetry | Three separate Poetry projects — [`backend`](RAG-streamlit/backend/), [`frontend`](RAG-streamlit/frontend/), [`pipelines`](RAG-streamlit/pipelines/) — so the ingestion pipeline is testable without a model | reference |

### Tooling & delivery

| Project | Stack | Demonstrates | Status |
|:---|:---|:---|:---|
| [`astro-starter`](astro-starter/) | Astro 7, React, Tailwind v4 | Islands as dependency inversion for the browser | reference |
| [`learning-doc`](learning-doc/) | Nuxt 4, Nuxt Content | The Engineering Atlas itself — content as a validated collection | reference |

---

## Running a project

Every project is self-contained. There is no root install.

```bash
cd <project>
npm install          # or: bun install · poetry install · ./mvnw
npm run dev
```

Check the repository's structural invariants without installing anything:

```bash
node .github/scripts/check-manifest.mjs
```

---

## How this repository is engineered

CI is driven by [`.github/projects.json`](.github/projects.json), which records
per project which checks are known to pass. **A check is enabled only after it has
been observed passing** — which is what keeps a green badge meaningful.

- [`ci.yml`](.github/workflows/ci.yml) diffs the change and runs a `fail-fast: false`
  matrix over only the affected projects.
- [`hygiene.yml`](.github/workflows/hygiene.yml) fails when the manifest, the
  filesystem, this README, the Atlas, and `dependabot.yml` disagree — or when a
  workflow file defines no `on:` triggers.

That last check exists because it is exactly how this repository broke. The full
account is in [docs/ENGINEERING.md](docs/ENGINEERING.md#postmortem-how-the-repository-went-red);
the short version is that a commented-out workflow is an *invalid* workflow, every
push failed in zero seconds for months, red stopped meaning anything, and
unverified dependency majors left four projects unable to install and six unable
to build.

**Further reading**

- [docs/ENGINEERING.md](docs/ENGINEERING.md) — the project contract, dependency policy, and known open work
- [ARCHITECTURE.md](ARCHITECTURE.md) — SOLID and Clean Architecture reference with code
- [DESIGN.md](DESIGN.md) — the design-system contract, in [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) format
- [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) — dependency policy and the catalogue of breakages already suffered
- [docs/decisions/](docs/decisions/) — architecture decision records

---

## Other projects (separate branches)

Beyond the projects above, this repository carries a set of **orphan branches**.
Each is a separate, unrelated project with its own history, not part of `main`.
They are outside the manifest and CI contract described above: no `projects.json`
entry, no Atlas page, and no checks run against them. They are kept as work
samples, and each is one `git switch <branch>` away. Dates are the branch's last
commit.

| Branch | What it is | Last commit |
|:---|:---|:---|
| [`Beth_template`](https://github.com/ibra-kdbra/Journey_FullStack/tree/Beth_template) | HTMX starter templates (Bun, Drizzle, Turso) and a FastAPI + HTMX variant, with a write-up on HTMX | 2026-11-27 |
| [`chat_portfolio`](https://github.com/ibra-kdbra/Journey_FullStack/tree/chat_portfolio) | A terminal-style portfolio site in HTML, Tailwind and plain JS commands (the Terminal Portfolio demo) | 2026-11-27 |
| [`cloudv3`](https://github.com/ibra-kdbra/Journey_FullStack/tree/cloudv3) | A web file manager (Thunar-inspired) with a client and a server, run with docker-compose | 2026-11-27 |
| [`dominium`](https://github.com/ibra-kdbra/Journey_FullStack/tree/dominium) | A multi-tenant SaaS website builder and agency dashboard with Stripe Connect (Next.js, Prisma, MySQL) | 2026-11-25 |
| [`editorMark`](https://github.com/ibra-kdbra/Journey_FullStack/tree/editorMark) | A markdown note-taking desktop app (Electron, React) | 2026-11-27 |
| [`flask_soft_ui_dashboard`](https://github.com/ibra-kdbra/Journey_FullStack/tree/flask_soft_ui_dashboard) | A dashboard template; its README is the Datta Able Django one despite the branch name | 2026-11-27 |
| [`glider_transition`](https://github.com/ibra-kdbra/Journey_FullStack/tree/glider_transition) | A React, Three.js and GSAP page-transition experiment | 2024-05-19 |
| [`gsap-honor`](https://github.com/ibra-kdbra/Journey_FullStack/tree/gsap-honor) | An imitation of the Honor MagicOS 7 homepage in React, GSAP and TypeScript | 2026-11-27 |
| [`hestia-cp`](https://github.com/ibra-kdbra/Journey_FullStack/tree/hestia-cp) | A HestiaCP QuickApp installer that adds several Node.js apps behind nginx and pm2 | 2026-11-27 |
| [`hypercalendar`](https://github.com/ibra-kdbra/Journey_FullStack/tree/hypercalendar) | A hypermedia-driven calendar proof of concept using HTMX and Hyperscript, no SPA | 2026-11-28 |
| [`inventory-backend`](https://github.com/ibra-kdbra/Journey_FullStack/tree/inventory-backend) | An order and inventory backend for a seafood restaurant (Express, TypeORM, Jest, Docker) | 2026-11-28 |
| [`iphone-3d_animation`](https://github.com/ibra-kdbra/Journey_FullStack/tree/iphone-3d_animation) | An iPhone 15 landing page in React, Three.js and GSAP (the iPhone 3D Animation demo) | 2026-11-27 |
| [`leetCode`](https://github.com/ibra-kdbra/Journey_FullStack/tree/leetCode) | A LeetCode clone (Next.js, Firebase, Recoil; the LeetCode Clone demo) | 2026-11-27 |
| [`minimap`](https://github.com/ibra-kdbra/Journey_FullStack/tree/minimap) | A react-three-fiber third-person controller with a minimap | 2025-07-09 |
| [`nubilum`](https://github.com/ibra-kdbra/Journey_FullStack/tree/nubilum) | A Next.js and Convex markdown and diagram document editor in the style of eraser.io | 2026-11-27 |
| [`padabot`](https://github.com/ibra-kdbra/Journey_FullStack/tree/padabot) | A SaaS event-monitoring app with per-event API endpoints (Next.js, Hono, Prisma) | 2026-11-27 |
| [`quiz_next_app`](https://github.com/ibra-kdbra/Journey_FullStack/tree/quiz_next_app) | A quiz app in Next.js with Vitest tests, deployed on Netlify | 2026-11-27 |
| [`web_avatar`](https://github.com/ibra-kdbra/Journey_FullStack/tree/web_avatar) | A 3D avatar hero section in react-three-fiber (the Web Avatar Creator demo) | 2026-11-27 |
| [`zentry-styled`](https://github.com/ibra-kdbra/Journey_FullStack/tree/zentry-styled) | A clone of the Zentry website in React, GSAP and Tailwind, for study only | 2025-03-16 |

---

## Live demos

Their source lives on the branches above.

- [iPhone 3D Animation](https://iphone-3d-animate-vnext.vercel.app) — source: [`iphone-3d_animation`](https://github.com/ibra-kdbra/Journey_FullStack/tree/iphone-3d_animation). **Currently unavailable.**
- [Terminal Portfolio](https://terminal-theme-resume.netlify.app/) — source: [`chat_portfolio`](https://github.com/ibra-kdbra/Journey_FullStack/tree/chat_portfolio)
- [Web Avatar Creator](https://avatar-web-blend.netlify.app/) — source: [`web_avatar`](https://github.com/ibra-kdbra/Journey_FullStack/tree/web_avatar)
- [LeetCode Clone](https://leetcode-copy.netlify.app) — source: [`leetCode`](https://github.com/ibra-kdbra/Journey_FullStack/tree/leetCode)

---

## License

MIT — see [LICENSE](LICENSE). To report a vulnerability, see [SECURITY.md](.github/SECURITY.md).
