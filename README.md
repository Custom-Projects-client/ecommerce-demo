# Swarnika API (backend)

REST API for the Swarnika demo jewellery store — Node.js, Express 5, TypeScript, Zod, JWT (httpOnly cookie) and PostgreSQL via Prisma.
The website lives in a separate repository (Swarnika frontend) and talks to this API through a same-origin proxy.

## Run locally

Requires Node 20+ and PostgreSQL 15+.

```bash
cp .env.example .env          # set DATABASE_URL and JWT_SECRET (32+ chars)
npm install
npx prisma migrate deploy     # create tables
npm run db:seed               # load demo data (resets data; use --if-empty to only seed an empty DB)
npm run dev                   # http://localhost:4000  ·  health: /api/health
```

| Command | What it does |
|---|---|
| `npm run dev` | Start with reload |
| `npm run build` / `npm start` | Compile to `dist/` and run |
| `npm run db:migrate` | Create a migration from schema changes |
| `npm run db:deploy` | Apply migrations |
| `npm run db:seed` | Reset and seed demo data |
| `npm test` | 45 integration tests against the database in `.env.test` (name must contain `_test`) |

## Environment variables

| Variable | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://user:pass@host/db?sslmode=require` | For Neon use the **direct** (non-pooler) string |
| `JWT_SECRET` | 64 random hex chars | Required, 32+ characters |
| `JWT_EXPIRES_IN_DAYS` | `7` | |
| `NODE_ENV` | `production` | |
| `PORT` | `4000` | Render sets this automatically |
| `COOKIE_SECURE` | `true` | `true` whenever served over HTTPS |
| `TRUST_PROXY_HOPS` | `2` | Proxies in front of the API: website proxy (Vercel/Netlify) + Render = 2 |
| `DEMO_ORDER_PROGRESSION_MINUTES` | `2` | Demo only — advances new orders one tracking step every N minutes (0 = off) |

## Deploy on Render (free)

`render.yaml` is a Blueprint: Render → **New → Blueprint** → this repo → paste `DATABASE_URL` when asked.
Build runs `npm ci --include=dev && prisma generate && build && prisma migrate deploy`; start seeds an empty database once, then runs the server.
Free instances sleep after ~15 min idle, so the first request afterwards takes 30–60 s.

## API

All endpoints, parameters and error codes: [docs/API.md](docs/API.md). Test results: [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md).

Demo login: `priya.sharma@example.com` / `Swarnika@123` (all 30 seeded customers share this password).
Demo payments: UPI `fail@demo` or card `4000 0000 0000 0002` decline; card `4242 4242 4242 4242` succeeds.
