# Next-Prisma-Starter

Next-Prisma-Starter is a boilerplate project designed to help you quickly set up a well-organized development environment for building web applications using Next.js, Prisma, Redux Toolkit, RTK Query, and Tailwind CSS for styling. This starter template provides a solid foundation for your projects, making it easier to get started with popular technologies and best practices.

## Tech Stack

- **Next.js**: A popular React framework for building server-rendered and statically generated applications.
- **Prisma**: A modern database toolkit for Node.js and TypeScript, making database access and management more efficient and developer-friendly.
- **Redux Toolkit**: A library that simplifies state management in React applications, enabling you to write scalable and maintainable code.
- **RTK Query**: A powerful data-fetching library that simplifies fetching, caching, and updating data in your React components.
- **Tailwind CSS**: A utility-first CSS framework for rapidly building custom user interfaces with minimal CSS code.

## Getting Started

To get started with Next-Prisma-Starter, follow these steps:

Prerequisites: Node.js 22+ and a running PostgreSQL server. This starter is **PostgreSQL only**: the Prisma client is created with the `@prisma/adapter-pg` driver adapter (`src/utils/client.ts`). Using MySQL or SQLite means changing the `provider` in `prisma/schema.prisma` and swapping in the matching Prisma driver adapter.

1. **Install Dependencies**: Navigate to the project directory and install the required dependencies.

   ```bash
   cd next-prisma-starter
   npm install
   ```

2. **Configure the Database**: Prisma 7 no longer reads the connection string from `prisma/schema.prisma`. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL database. The CLI reads it through `prisma.config.ts` and the app through the `pg` adapter.

   ```bash
   cp .env.example .env
   # edit .env: DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DBNAME?schema=public"
   ```

3. **Create the Schema**: Two migrations are already committed, so apply them:

   ```bash
   npx prisma migrate deploy
   ```

   While prototyping you can instead push the schema without migration files:

   ```bash
   npm run push
   ```

   Use `npx prisma migrate dev --name your_migration_name` only when you change `prisma/schema.prisma` and want a new migration.

4. **Seed Database**: To seed your database with dummy data.

   ```bash
   npm run seed
   ```

   also you can set limit of dummy data you need from the `config` file located at `src/config/default.ts`

5. **Start the Development Server**: Start the Next.js development server.

   ```bash
   npm run dev
   ```

6. **Open Your App**: Your application should now be running at [http://localhost:3000](http://localhost:3000). You can start building your project by modifying the source code located in the `src` directory.

## Folder Structure

Next-Prisma-Starter follows a well-organized folder structure to keep your codebase clean and maintainable. Here's a brief overview:

- `src`: Contains the application's source code, including pages, the Redux Toolkit store, and RTK Query API definitions.
- `prisma`: Contains Prisma-related files, including the database schema (`schema.prisma`) and migrations.
- `public`: Public assets such as images and fonts can be placed in this directory.
- `src/styles`: Global styles (Tailwind CSS is configured through `postcss.config.js`).
- `src/pages`: Next.js pages for routing and rendering components.
- `src/pages/api`: Custom API routes for server-side logic.
- `tests`: Vitest tests (`npm test`).

### API access

`GET /api/user` and `GET /api/post` are **public: this starter has no authentication**.
To limit the damage they are paginated (`?take=20&skip=0`; `take` defaults to 20 and
may not exceed 100, otherwise the response is 400 and the body says why) and `/api/user`
returns only `id`, `name`, `avatar` and `createdAt` - never email or role. The response
carries `pagination: { take, skip, total }`. If you add endpoints that expose more, add
real authentication (for example NextAuth or a verified session token) first.

```bash
next-prisma-starter/
├── prisma/
├── public/
├── src/
│   ├── config/
│   ├── pages/
│   │   └── api/
│   ├── redux/
│   │   └── api/
│   ├── styles/
│   └── utils/
├── tests/
├── .env.example
├── package.json
├── tsconfig.json
├── ...

```
