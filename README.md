# Sweety

Sweety is a small blood glucose log built with React, Express and PostgreSQL. Pick a date to see its four time slots. A slot with no reading has an **Add** button. Select a day in either monthly report to see or correct its readings.

![The demo account with three readings and an empty dinner slot](screenshots/daily.png)

[Add a reading](screenshots/entry.png) · [Month to date](screenshots/mtd.png) · [Previous month](screenshots/monthly.png) · [Mobile view](screenshots/mobile.png)

## Run locally

Use Node.js 22.13+ and PostgreSQL 16. Run all commands from the repository root. The client and server share one package.json.

### 1. Install and configure

```sh
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

On Windows, use `Copy-Item .env.example .env` in PowerShell for the copy step. Paste the generated string into `SESSION_SECRET` in `.env`. Update `DATABASE_URL` with your local PostgreSQL credentials. The default app port is 4000.

### 2. Create the database

With PostgreSQL running, create an empty database named `sweety` using pgAdmin or this command.

```sh
createdb -U postgres sweety
```

Create the tables and optionally load the demo account.

```sh
npm run db:setup
npm run seed
```

Log in with **demo@example.com** and **sweety-demo**, or register a new account. The seed fills the previous month and this month through today. It leaves dinner open today. Running the seed again fills missing slots and keeps existing values.

### 3. Start the server and client

Run `npm run server` in one terminal and `npm run client` in another. Open [localhost:5173](http://localhost:5173). Vite forwards requests under `/api` to Express.

To serve the compiled frontend from Express instead, stop the development server and run `npm run build` followed by `npm start`. Open [localhost:4000](http://localhost:4000).

## Run with Docker Compose

As an alternative, copy `.env.example` to `.env` and set `SESSION_SECRET`. Compose uses its own PostgreSQL volume and builds the database URL from `POSTGRES_PASSWORD`. It creates the tables when the app starts.

```sh
docker compose up --build -d
docker compose exec app npm run seed
```

Open [localhost:4000](http://localhost:4000). Use `docker compose down` to stop both services and keep the data.

## Tests

Run `npm test` for both suites, or `docker compose exec app npm test` with Compose.

- `npm run test:api` runs HTTP requests against Express and PostgreSQL. The database user needs permission to create a temporary schema. The tests remove that schema when finished. They cover sessions, account isolation, concurrent saves, edits on a full day, pagination and report boundaries.
- `npm run test:client` runs the reading form tests with Vitest and React Testing Library. These cover blank and fractional values, a duplicate response and editing an existing reading.

## Notes

- A day starts at midnight in India. Dates are stored as PostgreSQL `DATE` values. For 15 Oct 2026, **Month to date** covers 1–15 Oct and **Previous month** covers 1–30 Sep.
- The report average uses every reading in the period. The chart plots one average per day and leaves gaps for missing days. For example, the three readings in the screenshot give (96 + 142 + 128) / 3 = 122.0 mg/dl.
- Both the form and the API use the validation in `shared.js`. PostgreSQL permits only four slot names and enforces a unique combination of user, date and slot. This also handles two saves arriving at the same time.
- Passwords are hashed with bcrypt. Registration signs the user in. Each request gets the user ID from the server session. History is available at `GET /api/readings?page=1&limit=20`.
- With more time, I’d let each user choose a time zone, add CSV export for appointments and add rate limiting to login. The demo uses fictional readings.
