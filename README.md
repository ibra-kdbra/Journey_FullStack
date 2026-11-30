# Quiz App

A trivia quiz built with Next.js (App Router), React 19, TypeScript, Tailwind CSS 4 and Zustand. Questions come from the free [Open Trivia Database](https://opentdb.com) (OpenTDB) API; no API key is needed.

## Features

- Choose a category, difficulty, question type (multiple choice / true-false) and number of questions
- Timed mode with a per-question countdown (default 15 s); an unanswered question reveals the correct answer when time runs out
- Answer order is shuffled for every question (Fisher-Yates)
- Score tracking with a results screen, confetti for good scores and a "New Personal Best" badge
- Score history (last 10 runs) stored in the browser's `localStorage`
- Light/dark theme toggle, sound effects and background music toggle
- API layer with caching of the category list, request rate limiting, retry with backoff and friendly error messages (rate limit, no results, network failure)

## Getting started

Requires Node.js 20.9 or newer (`.nvmrc` pins 20).

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command                 | What it does                                  |
| ----------------------- | --------------------------------------------- |
| `npm run dev`           | Start the dev server                          |
| `npm run build`         | Production build                              |
| `npm start`             | Serve the production build                    |
| `npm run lint`          | Run ESLint                                    |
| `npm test`              | Run the Vitest unit tests (watch mode)        |
| `npm run test:ui`       | Run Vitest with its browser UI                |
| `npm run test:coverage` | Run the tests with coverage                   |

Use `npx vitest run` for a single non-watch test run (for example in CI).

## Project structure

- `app/` - App Router pages (`app/page.tsx` is the quiz setup screen, `app/@quiz/page.tsx` the quiz itself)
- `components/` - UI components (dropdowns, buttons, toggles, confetti)
- `lib/` - OpenTDB API client (`api.ts`), score history, sounds and utilities
- `store/` - Zustand store holding the quiz configuration and score
- `__tests__/` - unit tests for the API layer, store, score history and shuffle

## Deployment

The app is configured for [Netlify](https://www.netlify.com) via `netlify.toml` (`npm run build`, publish `.next`, `NODE_VERSION = "20"`, matching `.nvmrc` and the `engines` field in `package.json`). Connect the repository branch in Netlify and it builds on every push; no environment variables are required.
