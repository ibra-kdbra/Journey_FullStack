# nestjs-s.o.l.i.d

NestJS 12 examples of the five SOLID principles. Each principle has a folder
under `src/modules/`, with `Bad` and `Good` variants side by side in the code.
Persistence is Prisma 7 on SQLite (better-sqlite3 driver adapter, see
`docs/decisions/0004-migrate-to-prisma-7.md` at the repo root).

## Setup

```bash
npm ci
cp .env.example .env          # DATABASE_URL="file:./prisma/dev.db"
npx prisma generate           # also run by `npm run build`
npx prisma migrate deploy     # creates prisma/dev.db (git-ignored)
npm run start:dev             # http://localhost:9000
```

`DATABASE_URL` is resolved against the working directory (the project root),
not `prisma/`. `.env` and `*.db` are git-ignored; only `.env.example` is
tracked. If `DATABASE_URL` is unset, `PrismaService` falls back to the same
`file:./prisma/dev.db`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm test` | Unit specs (ts-jest, ESM mode) with Prisma mocked, no database needed once `prisma generate` has run |
| `npm run test:e2e` | Boots `AppModule` against the SQLite file in `DATABASE_URL` |
| `npm run lint` / `npm run build` | ESLint 10 / `nest build` |

## SOLID folder map

Every module below is imported by `AppModule`.

| Folder | Principle | Module | Routes |
| --- | --- | --- | --- |
| `SRP/products`, `SRP/emails`, `SRP/orders` | Single responsibility | `ProductsModule`, `EmailsModule`, `OrdersModule` | `GET /products` (rows of the `Product` table), `POST /orders` (body `{ "productId": positive integer }`; 400 if invalid, 404 if the product does not exist) |
| `OCP/payment`, `OCP/orders` | Open/closed: new payment methods are new `PaymentGateway` classes registered with `PaymentService`, no edits to it | `PaymentModule`, `OCPOrdersModule` | none yet; controller prefix is `/OCP/orders` |
| `LSP/pricing`, `LSP/orders` | Liskov substitution: `RegularPricingStrategy` and `SalePricingStrategy` are interchangeable as `PricingService` | `PricingModule`, `LSPOrdersModule` | `GET /LSP/orders/pricing/:id` (sale price, 20% off) |
| `ISP/notifications` | Interface segregation: separate `EmailNotification`, `SMSNotification`, `PushNotification` shapes | `NotificationModule` | `POST /email`, `POST /sms`, `POST /push-notification` |
| `DIP/storage` | Dependency inversion: the controller depends on the abstract `StorageFetcher`; the module chooses the implementation | `StorageModule` | `GET /storage/file/:filename` |
| (root) | | `AppModule` | `GET /` |

Route prefixes are unique across controllers. The ISP notification handlers and
the DIP storage fetchers are teaching stubs: they do not send mail or talk to
S3/Google Cloud, and the storage route fails once it reaches the stub client.
