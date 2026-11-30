# RentX API

Express 5 + TypeORM + tsyringe car-rental API (PostgreSQL). Interactive API docs are served at `/api-docs` (generated from `src/swagger.json`, which covers every route: session, user, categories, specifications, cars and rentals).

## Setup

Requirements: Node 22 and a running PostgreSQL.

```bash
npm ci                    # install dependencies
cp .env.example .env      # then fill it in (see Configuration below)
createdb rentx            # or any database named by DB_NAME
npm run migration:run     # create the tables
ADMIN_PASSWORD=change-me npm run seed:admin   # optional: create the admin user
npm run dev               # http://localhost:3333, docs at /api-docs
```

Other scripts: `npm run build` (tsc to `dist/`), `npm run lint`, `npm test` (the integration specs need PostgreSQL; set `DATABASE_URL` or the `DB_*` variables), `npm run migration:revert`.

# Car Registration

**Functional Requirements (RF)**
It should be possible to register a new car.

**Business Rules (RN)**
Only administrators can register cars.
It should not be possible to register a car with an already existing license plate.

* The car should be registered as available by default.

## Car Listing

**Functional Requirements (RF)**
It should be possible to list the available cars.
It should be possible to list the car by the name of the category.
It should be possible to list the car by the name of the brand.
It should be possible to list the car by the name of the car.

**Business Rules (RN)**
The user does not need to be logged into the system.

## Car Specification Registration

**Functional Requirements (RF)**
It should be possible to register a specification for a car.

**Business Rules (RN)**
It should not be possible to register a specification for a car not registered.
It should not be possible to register an existing specification for the same car.

## Car Image Registration

**Functional Requirements (RF)**
It should be possible to register the car's image.
It should be possible to list all cars.

**Non-Functional Requirements (RNF)**
Use multer for file uploads.

**Business Rules (RN)**
Only administrators can register images.
The user should be able to register more than one image for the same car.

## Car Rental

**Functional Requirements (RF)**
It should be possible to register a rental.

**Business Rules (RN)**
The rental must have a minimum duration of 24 hours.
It should not be possible to register a new rental if there is already one open for the same user.
It should not be possible to register a new rental if there is already one open for the same car.

## Configuration

Copy `.env.example` to `.env`. `JWT_SECRET` (random, at least 32 characters, for example `openssl rand -hex 32`) is required: the server refuses to start without it.

**Seeding the admin user**
`npm run seed:admin` reads `ADMIN_PASSWORD` (and optionally `ADMIN_EMAIL`, default `admin@ufc.br`). If `ADMIN_PASSWORD` is unset, a random password is generated and printed once; with `NODE_ENV=production` the seed refuses to run without it.
