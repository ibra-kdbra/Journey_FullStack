# Winful fish restaurant Automation Solution

## Background
Winful fish restaurant is a family-owned business with over a decade of experience in the seafood industry. The company heavily relies on QuickBooks for essential tasks such as invoicing, stocking, and accounting (this service does not integrate with QuickBooks). However, manual processes have led to frequent errors in daily operations, prompting the need for an automated solution.

## Challenges
- Lack of a defined and automated process from order-taking to packaging, resulting in a notable number of human errors.
- Absence of a digital product catalog, limiting customer engagement and sales opportunities.

## Solution
To address these challenges, we have developed a NestJS application integrated with Twilio for real-time inventory tracking and order processing. The solution allows sales, warehouse, and admin personnel to use their smartphones to interact with a WhatsApp chatbot, enabling seamless communication and access to inventory information and reports.

## Benefits of WhatsApp Integration
- **Platform Portability**: WhatsApp is available on various platforms, ensuring accessibility for users regardless of their device.
- **No UI/UX Design Needed**: Utilizing WhatsApp's existing interface eliminates the need for additional design efforts, saving time and resources.
- **Low Cost**: Integrating WhatsApp is cost-effective, with affordable pricing plans for WhatsApp Business API and free usage for personal or small-scale business purposes.
- **Flexibility**: Leveraging WhatsApp's features such as text messaging, image sharing, and group chats offers flexibility in communication within the application.
- **Availability**: WhatsApp has a large user base worldwide, making it an accessible communication channel for your application's users.

## Video Demonstration
- **[Link to Video Demonstration](https://drive.google.com/file/d/1PZkC4S7X-VxIHeRyu2QMBo1XIYu1vxxM/view?usp=sharingw)**
- ![Whatsapp Chatbot](captures/whatsapp.gif)

## Bar Chart
![Bar Chart Daily Report](captures/daily_report_undefined.jpg)
![Bar Chart Product Report](captures/daily_report_product.jpg)

## Features
- Real-time inventory tracking: Keep track of available stock levels and receive notifications for low stock.
- Automated order processing: Streamline the order-taking process from initiation to packaging, reducing human errors.
- Digital product catalog: Provide customers with a digital catalog for easy browsing and ordering.
- WhatsApp chatbot: Enable sales, warehouse, and admin personnel to interact with the system via WhatsApp for convenience and efficiency.

## Tech stack
NestJS 10 (Node.js, TypeScript), TypeORM with MySQL (migrations only), Firebase Auth for bearer tokens, Twilio WhatsApp webhooks, and chartjs-node-canvas + AWS S3 (SDK v3) for the report charts.

## How to Use
Prerequisites: Node.js 18+, a MySQL 8 database (docker compose can start one), a Firebase service account, a Twilio account with a WhatsApp sender, and an S3 bucket for report images.

1. **Install dependencies**: `npm ci`. The `canvas` package used for charts needs Cairo/Pango system libraries when no prebuilt binary exists for your Node version.
2. **Configure the environment**: copy `.env.example` to `.env` and fill in every variable (see the comments in that file).
3. **Start MySQL**: `docker compose up -d mysqldb` (published on port 8989), or point `MYSQLDB_*` at an existing MySQL server.
4. **Run the application**: `npm start` (or `npm run start:dev` to watch). Pending migrations run at startup.
5. **Connect Twilio**: set the WhatsApp incoming-message webhook to `POST <TWILIO_WEBHOOK_URL>` (`/notifications/incoming-message`) and have your scheduler call `POST /notifications/cronjob/send-message` with the `x-cron-secret` header.
6. **Interact via WhatsApp**: sales, warehouse, and admin personnel can now access inventory information, place orders, and generate reports.

Tests: `npm test`. Build: `npm run build`.

## Contributors
- Calvin Tsang - Backend Developer / Leader
- Farouq Khan - Backend developer
- Christa Cheung - QA Tester / BA
- Lavi Leung - UI/UX Designer






## Security configuration

- All routes require a valid `Authorization: Bearer <Firebase ID token>` header; it is verified (signature, expiry, revocation) with firebase-admin using the app initialised from `FB_CONFIG`. Only routes marked `@Public()` skip this.
- `POST /notifications/incoming-message` is public but verified with the `X-Twilio-Signature` header (auth token from `TWILIO_KEY`; set `TWILIO_WEBHOOK_URL` to the public URL Twilio calls).
- `POST /notifications/cronjob/send-message` requires `CRON_SECRET` (`x-cron-secret` header).
- `GET /notifications/message/test` needs a JWT and is disabled when `NODE_ENV=production`.

See `.env.example` for the full list of variables.

## Database and migrations

The schema is managed only by TypeORM migrations in `src/migration` (`synchronize` is always off). Pending migrations run automatically at startup; you can also run them by hand:

- `npm run migration:run` / `npm run migration:revert`
- after changing an entity: `npm run migration:generate -- src/migration/<Name>` against a database that is up to date, then review the generated SQL.

`MYSQLDB_HOST`, `MYSQLDB_USER`, `MYSQLDB_PASSWORD` and `MYSQLDB_NAME` are required; the app aborts at startup if any is missing (`MYSQLDB_PORT` defaults to 3306). Dependencies are installed from the committed `package-lock.json` (`npm ci`, also in the Dockerfile).
