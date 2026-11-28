# nuxt-clean-architecture

Two things live here, and the first one is the reason to read it.

1. **A six-stage refactor**, `layers/version-01` through `version-06`, taking one
   small component from "everything inline" to "use case behind a repository
   interface" — one step at a time, each step runnable, each step's tests included.
2. **`layers/newsletter`**, the finished pattern applied to a real feature.

Most Clean Architecture examples show you the destination. This one shows the six
moves that get there and what each one actually buys, which is the part that is
hard to learn from a finished layer map.

![Clean Architecture layers](./cleanArchitecture.png)

---

## The refactor, stage by stage

The subject is deliberately mundane: a banner that appears when the app version
changes and hides once dismissed. Small enough to hold in your head, real enough
to have a bug in it.

| Stage | The move | What it buys | Test files |
|:--|:--|:--|--:|
| **01** | Everything in `VersionBanner01.vue` — `useRuntimeConfig()`, `localStorage`, `onMounted`, all inline | Nothing yet. This is the baseline, and the three `// CATCH:` comments mark a latent bug: the version can be `undefined` | 0 |
| **02** | Logic lifted into a `useVersion()` composable | The logic becomes reachable from a test at all | 3 |
| **03** | Presentation split from container — `VersionBannerUI.vue` renders, `VersionBanner03.vue` wires | The markup can be tested on props alone, with no `localStorage` in sight | 1 |
| **04** | The composable gets its own unit tests | Behaviour is pinned before it gets moved again. The "initial state" test cannot be written here: `onMounted` has already run by the time a test can look, and two attempts at it sat skipped until they were removed. Stage 05 is the fix | 3 |
| **05** | `onMounted` replaced by an explicit `init()` | The composable stops depending on the Vue lifecycle, so a test can drive it directly instead of mounting a component | 3 |
| **06** | `useVersion(repository)` takes an `IVersionRepository`; in-memory and `localStorage` implementations satisfy it | `localStorage` disappears from the composable entirely | 4 |

### The payoff is visible in stage 06

The interface declares `storeVersion: (version: string) => void`. The current
version, though, is `string | undefined`. So the moment the dependency is inverted,
the type checker refuses the call — and the bug that stage 01 could only mark with
a comment has to be handled:

```ts
const close = () => {
  isVisible.value = false
  if (version) repository.storeVersion(version)
}
```

That is the argument for the abstraction, in three lines. Not that it is tidier —
that it made a latent bug impossible to ignore.

Stage 06 also drops `VERSION_KEY` from the composable. Where the value is stored
stopped being the composable's business.

---

## The newsletter layer

The same shape, applied to a feature with rules worth having: subscribing an email
address to a newsletter.

```
layers/newsletter/
  domain/
    entities/subscriber.ts
    ports/newsletter-repository-interface.ts    ← declared here, implemented outside
    usecases/subscribe-use-case.ts
  repositories/
    in-memory-newsletter-repository.ts
    supabase-newsletter-repository.ts
    newsletter-repository-factory.ts
  composables/useNewsletter.ts
  components/NewsletterForm.vue                 ← a Humble Object: markup and events only
  pages/newsletter/
  __tests__/                                    unit · component · e2e
```

`subscribe-use-case.ts` is where the rules live: validate the address, reject a
duplicate, translate repository failures into messages a person can act on. It
imports its repository as an interface and never learns whether the answer came
from Supabase or a Map.

Failures are values, not exceptions. `app/shared/result.ts` defines a `Result`
type, so a use case returns `success(subscriber)` or
`failure('Email address already exists')` and callers must handle both.
`app/shared/email.ts` does the same for validation.

### Which repository runs, and how to configure it

The choice is made from configuration alone, in one place:
`layers/newsletter/plugins/newsletter-repository.ts`. It runs once per Nuxt app,
asks `selectRepositoryKind` whether `runtimeConfig.public.supabase` has both a URL
and a key, and provides the result as `useNuxtApp().$newsletterRepository`. There
is no `NODE_ENV` or test-runner check anywhere in application code.

| Environment variables set | Repository | Notes |
|:--|:--|:--|
| `SUPABASE_URL` **and** `SUPABASE_KEY` | Supabase | In `pnpm dev`, `pnpm build` and production alike |
| either one missing | in-memory | Logs a warning; subscriptions live in memory only and the form still works |

Copy `.env.example` to `.env` and fill in the two values (URL and anon key from the
Supabase dashboard, Project Settings, API). `nuxt.config.ts` registers
`@nuxtjs/supabase` only when both are present at build time, because the module
fails every request without them, so the plugin's check and the module's
registration always agree. Tests have no credentials, so they get the in-memory
repository without being told to, and anything that needs a different one injects
it (see below).

`useNewsletter` takes an optional use case and otherwise builds one from the shared
repository:

```ts
export const useNewsletter = (customSubscribeUseCase?: ISubscribeUseCase) => {
  const subscribeUseCase = customSubscribeUseCase
    ?? createSubscribeUseCase(useNuxtApp().$newsletterRepository)
  // ...
}
```

Because the repository is created once per app, a duplicate address is detected
across components and page visits, not only inside one component instance. (The
in-memory repository is still per browser tab and per server process; it is a
development stand-in, not storage.)

The optional argument is a pragmatic compromise: strict constructor injection would
mean threading the use case through every caller. Unit tests pass a use case
directly; component tests mount with `mountSuspended` and use the app's real
in-memory repository.

---

## Running it

pnpm, declared in `packageManager` and pinned by `pnpm-lock.yaml`. CI installs
with `pnpm install --frozen-lockfile`, so the lockfile is verified on every run
rather than merely carried:

```bash
pnpm install
pnpm dev

pnpm test:unit     # vitest, single run
pnpm test          # vitest in watch mode
pnpm test:coverage
pnpm test:e2e      # playwright
pnpm lint
pnpm build
```

CI runs install and build for this project. The Playwright e2e specs need browser
binaries and are not part of it.

Layers under `layers/` are auto-registered by Nuxt, so all six stages compile and
their tests all run. The home page deliberately renders only two of them —
`VersionBanner01` and `VersionBanner06`, the before and the after, stacked. The
intermediate banners exist and are labelled `(02)` … `(05)`; drop one into
`app/pages/index.vue` to see that stage running.

---

## Read alongside

- [`vue3-clean-architecture`](../vue3-clean-architecture/) — the same destination in a
  plain Vite SPA. Read it after this one to see what the pattern looks like with the
  meta-framework removed.
- [`rn_clean_architecture`](../rn_clean_architecture/) — the same layering on mobile.
- [`ARCHITECTURE.md`](../ARCHITECTURE.md) — the repository-wide contract.
