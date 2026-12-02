# Kodeara CRM API

Production-quality REST API for Kodeara's internal CRM, built with **Node.js 20**, **TypeScript (strict)**,
**Express 5** and **MongoDB/Mongoose**. A separate frontend (built elsewhere) consumes this API.

- All money is handled as **integer paise** and computed **server-side**.
- Writes are validated with **zod**; secrets are never logged or returned.
- Multi-document writes (quotation `convert`, payments, first-run setup) run in **transactions**.

## Project layout

The deployable Node project lives in [`backend/`](./backend):

```
backend/
  src/
    server.ts app.ts config.ts db.ts errors.ts
    middleware/  models/  schemas/  routes/  services/  jobs/  utils/
  tests/         unit + integration tests (vitest + supertest + mongodb-memory-server)
  .env.example   environment variable names only
  package.json   scripts, deps, pinned Node engine
render.yaml      Render Blueprint (rootDir: backend)
smoke-test.sh    curl end-to-end smoke test
```

## Requirements

- Node.js **20 LTS** (see `engines` in [`backend/package.json`](./backend/package.json)).
- A MongoDB database. **Atlas or any replica set is required for full transaction support**; a
  standalone mongod works too and the API logs a warning, falling back to ordered writes.

## Local setup

```bash
cd backend
npm ci
cp .env.example .env      # then fill in the values
npm run dev               # http://localhost:3000 (tsx watch)
```

Then open a second terminal and run the smoke test (see [Smoke test](#smoke-test)) or call the API directly.

### Environment variables

| Variable          | Required | Default                                        | Notes                                                                     |
| ----------------- | -------- | ---------------------------------------------- | ------------------------------------------------------------------------- |
| `PORT`            | no       | `3000`                                         | Render injects this; the server binds `0.0.0.0`.                          |
| `NODE_ENV`        | no       | `development`                                  | `development` \| `production` \| `test`.                                  |
| `LOG_LEVEL`       | no       | `info`                                         | pino level: `fatal…trace` or `silent`.                                    |
| `MONGODB_URI`     | **yes**  | –                                              | Full connection string. May contain `<username>`/`<password>` placeholders. |
| `DB_USERNAME`     | no       | –                                              | Substituted into `MONGODB_URI` (URL-encoded) when present.                |
| `DB_PASSWORD`     | no       | –                                              | Substituted into `MONGODB_URI` (URL-encoded) when present.                |
| `DB_NAME`         | no       | `kodeara_crm`                                  | Database name.                                                            |
| `JWT_SECRET`      | **yes**  | –                                              | Minimum 32 characters. Production refuses to start if missing/weak.       |
| `ALLOWED_ORIGINS` | no       | `http://localhost:3000,http://localhost:5173`  | Comma-separated **exact** origins. No wildcard in production.             |

`GET /health` responds without touching the database, so Render's health check passes before Mongo is ready.

## Scripts (run from `backend/`)

| Script                 | Description                                        |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Watch-mode dev server (`tsx`).                     |
| `npm run build`        | Type-check and compile to `dist/` (`tsc`).         |
| `npm start`            | Run the compiled server (`node dist/server.js`).   |
| `npm run lint`         | ESLint (zero warnings) over `src` and `tests`.     |
| `npm run format`       | Prettier write.                                    |
| `npm test`             | Vitest run (unit + integration).                   |
| `npm run test:watch`   | Vitest watch mode.                                 |

## Testing

```bash
cd backend
npm test
```

Integration tests run against the database configured in `backend/.env`: when `MONGODB_URI`
points at a remote cluster (MongoDB Atlas), the suite uses it and an **isolated `kodeara_test`
database** that is dropped/recreated per run, so transactions are exercised for real without
touching production data. Only when no remote URI is set does it fall back to an in-memory
**MongoDB replica set** via `mongodb-memory-server` (which downloads a `mongod` binary on first use).
Tests cover:

- **Unit:** money math (paise, GST, discounts, payment balances), document numbering formats,
  status-transition guards and the role/permission matrix.
- **Integration:** first-run setup → login → refresh rotation & reuse detection → create client →
  create quotation from a seeded template → accept → convert (idempotent) → invoice → partial
  payment → receipt, plus permission denials (`member` blocked from finance/reports/backup),
  concurrent document numbering and quotation status transitions.

## API

- Base path: **`/api/v1`** (JSON only). Protected routes require `Authorization: Bearer <accessToken>`.
- OpenAPI document: `GET /api/v1/openapi.json`.
- Success: `{ "ok": true, "data": ... }`; lists add `"meta": { page, limit, total }`.
- Error: `{ "ok": false, "error": { code, message, fieldErrors? } }` with codes
  `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL`.
- First run: `GET /auth/setup-status`, then `POST /auth/setup` to create the Founder
  (works only while zero users exist).

## Smoke test

With the server running locally (or against any deployed URL):

```bash
# requires curl + jq
BASE_URL=http://localhost:3000 ./smoke-test.sh
```

It walks the full flow: setup/login → create a client → create a quotation from a template →
accept → convert → record a partial payment and print the receipt number.

## Deploying to Render

This repository ships a [`render.yaml`](./render.yaml) Blueprint (repo root, `rootDir: backend`).

1. Push the repo to GitHub/GitLab.
2. In Render choose **New → Blueprint** and select the repo. Render reads `render.yaml` and creates
   the `kodeara-crm-api` web service (`npm ci --include=dev && npm run build`, `npm start`, health
   check `/health`). `MONGOMS_DISABLE_POSTINSTALL=1` is set so the ~600 MB MongoDB test binary is
   never downloaded during the build.
3. Set the secret env vars (`MONGODB_URI`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`,
   `ALLOWED_ORIGINS`) in the Render dashboard — they are declared with `sync: false` and are never stored in git.
4. The Node version is pinned via `NODE_VERSION` (`20.18.1`) and the `engines` field in `package.json`.

> If you move the project to the repository root, drop `rootDir` from `render.yaml`.

### Free instance behaviour

Free Render web services **sleep after ~15 minutes without traffic** and take roughly a minute to
wake up on the next request. The API is designed to start fast: index building and data seeding do
not block the first `/health` response. Have the frontend show a "waking up the server…" state and
retry once. Upgrading to a paid plan removes the sleep.

### MongoDB Atlas network access

Allow Render's outbound IPs in **Atlas → Network Access** (or temporarily add `0.0.0.0/0` while
testing, then tighten it). Use a connection string that includes the database user credentials
(`MONGODB_URI`, optionally with `DB_USERNAME`/`DB_PASSWORD` placeholders).

### CORS

Set `ALLOWED_ORIGINS` to the **exact** frontend origin(s), comma-separated (e.g.
`https://app.kodeara.com`). Wildcards are rejected in production.
"# CRM-kodeara" 
