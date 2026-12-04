# BETH Stack Template

This is a template for a BETH stack project. It is a simple web application that uses the following technologies:

- [B]un.js
- [E]lysia
- [T]urso Database
- [H]TMX
- 
<div align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/bun/bun-original.svg" height="60" />     
  <img
  src="./Icons/htmx.svg"
  alt="HTMX"
  height="60"/>
<img
  src="./Icons/turso.svg"
  alt="Turso"
  height="60"/>
</div>

Other technologies used:

- Typescripts
- Drizzle
- Tailwind CSS
- Kitajs
- Hand-rolled sessions (hashed tokens, sliding expiry), Arctic for OAuth, argon2id passwords

## Getting Started

![Preview](public/ss.png)

To get started, clone this repository and run `bun install` to install the dependencies. Then, run `bun start` to start the development server.

## Database

The database is a Turso database. It is sqlite on Edge. The database schema is located in the `models/db/` folder `schema.ts`.

### Migrations

To create a migration, run :

```bash
bun db:generate
```

This will create a migration file in the `models/db/migrations` folder.
To run the migrations, run :

```bash
bun db:migrate
```

## What's next ?

- [x] Github and Google OAuth (Arctic) ✅
- [ ] Basic Components
- [ ] Documentations
- [ ] Dockerfile
