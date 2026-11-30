# ADR-0006: Keep the course lessons in a private repository

- **Status:** accepted
- **Date:** 2026-11-30
- **Scope:** `learning-doc`

## Context

[ADR-0003](0003-atlas-replaces-course-site.md) reframed `learning-doc` as the
Engineering Atlas and chose to "keep the existing courses" as a secondary
section. Those courses (146 lesson files in 11 courses) lived in
`learning-doc/content/courses/`, alongside transcript verifiers that replayed the
Redis, psql, Docker and Go lessons against real servers. The verifiers needed
PostgreSQL 16, wal2json, Redis and Go on the CI runner, and a pinned
`ubuntu-24.04` image to get them.

The lessons are the author's content, not this repository's code, and the tooling
that verified them made the public CI heavier than the Atlas needs.

## Decision

The lessons and their verifiers moved to a private GitLab repository
(`ibra_kdbra/journey-course-verifiers`) in
[#1757](https://github.com/ibra-kdbra/Journey_FullStack/pull/1757).
`learning-doc/scripts/fetch-courses.mjs` copies its `courses/` into
`content/courses/` (git-ignored) before `dev`, `build` and `generate`, and
`hygiene.yml` runs it before `check-courses.mjs`. The token is the
`LEARNING_DOC_COURSES_TOKEN` secret, passed to learning-doc's build only. Without
a token a previously fetched copy is used; with neither, the build fails rather
than produce a site with no courses (`COURSES_SKIP=1` opts out on purpose).

This supersedes the part of ADR-0003 that keeps the courses in the tree. The
Atlas, its tracks and its binding to `projects.json` are unchanged.

## Consequences

**What this buys us.** The lessons stay out of the public tree. CI drops the
database, Redis and Go setup and the runner pin, and learning-doc's `test` check
goes to `false` because the lessons are tested where they live.

**What it costs us.** Building `learning-doc` and running the course registry
check need a read-only token, so a fork or a first-time contributor cannot build
the full site without `COURSES_SKIP=1`. The token must be set as both an Actions
and a Dependabot secret.

**What it forecloses.** Reviewing a lesson change in this repository's pull
requests.

## Alternatives considered

| Option | Why not |
|:---|:---|
| Keep the lessons public and the verifiers in CI | The lessons are not this repository's code, and the verifiers cost CI time and a pinned runner for content the Atlas does not need |
| Delete the courses | They are real work; moving them preserves them |
| A git submodule | Needs credentials on every clone, not only on the builds that use the content |

## Revisit when

The lessons are published openly, or a second consumer needs them, which would
justify a package rather than a fetch script.
