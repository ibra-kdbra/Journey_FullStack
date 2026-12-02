# PadaBot: SaaS Monitoring App

### Overview

PadaBot is a powerful SaaS monitoring tool designed to simplify event tracking and alerting for developers. With PadaBot, you can:

- Effortlessly create and define custom events within an intuitive dashboard.
- Generate unique API endpoints for each event.
- Integrate PadaBot into your applications using the provided endpoints.
- Receive instant Discord message alerts whenever an event occurs, keeping you informed in real-time.

### Key Features

- **User-friendly Dashboard:** A sleek and intuitive interface for managing events, viewing alerts, and customizing settings.
- **Customizable Events:** Define events with specific criteria and trigger conditions.
- **Reliable API Endpoints:** Secure and efficient API endpoints for seamless event reporting.
- **Discord Integration:** Receive instant alerts via Discord, ensuring you're always in the loop.
- **Built with Cutting-Edge Technologies:** Leveraging Next.js, Tailwind CSS, TypeScript, Shadcn, Prisma (serverless SQL), hono.js, Stripe, and Wrangler for a robust and scalable solution.

### Benefits

- **Increased Productivity:** Streamline event tracking and reduce manual monitoring efforts.
- **Enhanced Visibility:** Gain real-time insights into critical events within your applications.
- **Improved Response Time:** Receive instant alerts, enabling faster issue resolution and minimizing downtime.
- **Simplified Development:** Easily integrate PadaBot into your projects with minimal effort.
- **Cost-Effective Solution:** A budget-friendly monitoring solution tailored for developers.

### Getting Started (local development)

Prerequisites: Node.js 20+ (CI uses 22), a PostgreSQL database (for example a free [Neon](https://neon.tech) project), a [Clerk](https://clerk.com) application, a [Stripe](https://stripe.com) account (test mode is fine) and a Discord bot.

1. Install dependencies (this also runs `prisma generate`):

   ```bash
   npm ci
   ```

2. Create your env file and fill in every value:

   ```bash
   cp .env.example .env
   ```

   | Variable | Where to get it |
   | --- | --- |
   | `DATABASE_URL` | PostgreSQL connection string (Neon dashboard > Connection details) |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk dashboard > API keys |
   | `NEXT_PUBLIC_APP_URL` | Base URL of the app, `http://localhost:3000` locally, your production domain when deployed |
   | `STRIPE_SECRET_KEY` | Stripe dashboard > Developers > API keys |
   | `STRIPE_WEBHOOK_SECRET` | Printed by `stripe listen --forward-to localhost:3000/api/webhooks/stripe` locally, or the signing secret of the webhook endpoint in production. The endpoint must send `checkout.session.completed` |
   | `DISCORD_BOT_TOKEN` | Discord developer portal > your application > Bot > Token. Users must share a server with the bot to receive DMs |
   | `PADABOT_API_KEY` | Only used by the manual smoke test `test.js` |

3. Create the database tables:

   ```bash
   npx prisma db push
   ```

4. Start the dev server and open http://localhost:3000:

   ```bash
   npm run dev
   ```

5. Sign up, create an event category, copy your API key from the dashboard and send an event:

   ```bash
   curl -X POST http://localhost:3000/api/v1/events \
     -H "Authorization: Bearer <your api key>" \
     -H "Content-Type: application/json" \
     -d '{"category": "signup", "description": "New user", "fields": {"plan": "free"}}'
   ```

   Set your Discord user ID in the account settings first, otherwise the API returns 403.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint (`next lint`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run prisma:validate` | Validates `prisma/schema.prisma` (needs `DATABASE_URL` set to any URL) |
| `npm test` | Vitest unit tests (Prisma, Discord and Stripe are mocked, no network needed) |
| `npm run build` | Production build |

CI (`.github/workflows/ci.yml`) runs install, lint, typecheck, `prisma validate`, tests and build on every push and pull request to this branch.

### Technologies Used

- **Frontend:** Next.js, Tailwind CSS, TypeScript, Shadcn
- **Backend:** Prisma (serverless SQL), hono.js, Clerk (auth)
- **Payments:** Stripe
- **Deployment:** Netlify (the production URL is https://padabot.netlify.app). The app is a standard Next.js app, so any host that supports Next.js works; set the same environment variables there.
