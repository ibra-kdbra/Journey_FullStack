<div align="center" id="top" className="mb-10">
<img src="./public/assets/logo.png" alt="icon" width="150" height="150" />

&#xa0;

  <img src="./public/assets/preview2.png" alt="preview" />

<a href="https://dominiump.netlify.app/">Demo</a>

</div>

# SaaS Website Builder, Project Management, and Dashboard with Stripe

Dominium is a SaaS platform leverages the latest technologies including Next.js 14.2.25, Stripe Connect, Prisma, PostgreSQL, and Tailwind to offer a robust solution for building websites, managing projects, and handling financial transactions seamlessly. Designed for agencies, freelancers, and businesses, our platform simplifies the digital landscape through an intuitive interface and powerful features.

## Features

- **Multivendor B2B2B SaaS**: Cater to a broad range of businesses with multi-vendor support.
- **Agency and Sub Accounts**: Manage multiple client accounts under a single agency dashboard.
- **Unlimited Funnel Hosting**: Launch and host as many marketing funnels as you need.
- **Full Website & Funnel Builder**: Create stunning websites and funnels with ease.
- **Role-based Access Control**: Assign roles and permissions for team collaboration.
- **Stripe Subscription Plans**: Offer customizable subscription services.
- **Stripe Add-on Products**: Extend your service offerings with add-on products.
- **Stripe Connect Integration**: Facilitate secure and seamless financial transactions.
- **Custom Dashboards**: Track performance, sales, and more with tailored dashboards.
- **Media Storage**: Store and manage digital assets efficiently.
- **Stripe Product Sync**: Keep your Stripe products in sync with your platform.
- **Custom Checkouts on Funnels**: Optimize conversion with customizable checkout experiences.
- **Lead Generation from Funnels**: Capture and manage leads directly from your funnels.
- **Kanban Board**: Organize tasks and projects with a visual Kanban board.
- **Project Management System**: Manage your projects with comprehensive tools.
- **Notifications**: Stay updated with real-time alerts and notifications.
- **Funnel Performance Metrics**: Analyze funnel performance to optimize strategies.
- **Agency and Subaccount Metrics**: Gain insights into your agency's overall performance.
- **Graphs and Charts**: Visualize data with dynamic graphs and charts.
- **Light & Dark Mode**: Enhance user experience with theme options.
- **Functioning Landing Page**: Get started quickly with a ready-to-use landing page.

## Getting Started

1. **Prerequisites**: Node.js 20 or newer (with npm) and a PostgreSQL database (for example [Neon](https://neon.tech) or a local server). You also need Clerk, Stripe and UploadThing accounts.
2. **Installation**:
    ```sh
    npm ci
    ```
    This also runs `prisma generate` (via `postinstall`).
3. **Configuration**: copy the example environment file and fill in every value (Clerk, Stripe, UploadThing, the platform fee settings and your PostgreSQL connection strings):
    ```sh
    cp .env.example .env
    ```
    `DATABASE_URL` and `DIRECT_URL` must point at PostgreSQL (the Prisma provider is `postgresql`). `CHECKOUT_ALLOWED_ORIGINS` optionally lists extra origins that may call the public checkout endpoint cross-origin.
4. **Database**: apply the migrations to an empty database:
    ```sh
    npx prisma migrate deploy
    ```
5. **Running the Application**:
    ```sh
    npm run dev
    ```
    This will start the application in development mode on `http://localhost:3000`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (needs working Stripe keys, see below) |
| `npm run lint` | `next lint` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests (Vitest) for the auth/permission helpers and Stripe webhook handling |

`npm run build` prerenders pages that call the Stripe API (`/pricing`, `/site`), so it only succeeds with a valid `STRIPE_SECRET_KEY`. CI therefore runs lint, typecheck and tests but not the build.

## Prisma migrations

The migration folders are not duplicates. Prisma split the original schema into pairs, and both halves are required and already applied on existing databases, so none were removed:

- `20240409002637_init` creates the enums and tables; `20240410001342_init` adds their foreign keys.
- `20240416215958_add_layers` creates the `Layer` table; `20240416221636_add_layers` adds its foreign key.

`npx prisma migrate deploy` on an empty database applies all four, and `prisma migrate diff` against `schema.prisma` reports no drift.

## Notes

- The agency fee variable is now `NEXT_PUBLIC_PLATFORM_AGENCY_PERCENT` (preferred). The old misspelled `NEXT_PUBLIC_PLATFORM_AGENY_PERCENT` is still read as a fallback, so existing deployments keep working; rename it when convenient.
