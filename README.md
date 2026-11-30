# iPhone 15 Pro 3D Website

An Apple-style product page for the iPhone 15 Pro: a 3D model you can rotate, recolor and resize, GSAP scroll animations and a custom video carousel. Built with React, Three.js (React Three Fiber / Drei), GSAP and Tailwind CSS on Vite.

This project was built following the "Apple iPhone 3D website" tutorial from JavaScript Mastery; models, videos and design belong to their respective owners and are used here for learning only.

## Features

- 3D iPhone model with selectable colors and two sizes (6.1" / 6.7")
- Scroll-triggered animations powered by GSAP
- Custom video carousel built with GSAP
- Responsive layout (Tailwind CSS)
- Optional error and performance monitoring with Sentry

## Getting started

Requires Node.js 18 or newer.

```bash
npm install
cp .env.example .env.local   # optional, see Environment variables
npm run dev
```

## Scripts

| Command           | What it does                                   |
| ----------------- | ---------------------------------------------- |
| `npm run dev`     | Start the Vite dev server                      |
| `npm run build`   | Production build into `dist/`                  |
| `npm run preview` | Serve the production build locally             |
| `npm run lint`    | Run ESLint (fails on any warning)              |

## Environment variables

Copy `.env.example` to `.env.local`. Every variable is optional; the app runs without any of them.

| Variable            | Used for | Notes |
| ------------------- | -------- | ----- |
| `VITE_SENTRY_DSN`   | Runtime (browser) | Enables Sentry error reporting, tracing and session replay when set. Leave empty to disable Sentry. |
| `SENTRY_AUTH_TOKEN` | Build time only | When set, the build uploads sourcemaps to Sentry and removes them from the output. When empty, the Sentry plugin is skipped and no sourcemaps are produced. Never commit a real value. |

## Deployment

The site is deployed on [Vercel](https://vercel.com). `vercel.json` sets the production branch to `iphone-3d_animation` and disables preview branches, so pushes to that branch publish to production.

To deploy your own copy: import the repository in Vercel (framework preset Vite, build command `npm run build`, output directory `dist`), set the production branch to match `vercel.json`, and add `VITE_SENTRY_DSN` / `SENTRY_AUTH_TOKEN` in the project's environment variables if you want Sentry.
