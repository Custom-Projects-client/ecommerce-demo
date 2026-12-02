# Swarnika: demo jewellery store

A full-stack, customer-facing demo e-commerce site inspired by Zinger Ecomm. It has its own React storefront, Express API and PostgreSQL database, filled with realistic Indian jewellery data. **There is no admin side.**

| | |
|---|---|
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 3, Redux Toolkit, React Router 6, Axios |
| Backend | Node.js, Express 5, TypeScript, Zod validation, JWT (httpOnly cookie) + bcrypt |
| Database | PostgreSQL 17 + Prisma 6 (migrations + seed) |
| Tests | Vitest + Supertest (45 API tests), Vitest (frontend units) |
| Deploy | Docker Compose: `db` + `api` + `web` (nginx) |

## Sample logins

All 30 seeded customers use the password **`Swarnika@123`**.

| Who | Email | Mobile |
|---|---|---|
| **Priya Sharma** (main demo account: orders in every state, a saved bag and wishlist) | `priya.sharma@example.com` | `9000010001` |
| Aarav Patel | `aarav.patel@example.com` | `9000010002` |
| Ananya Iyer | `ananya.iyer@example.com` | `9000010003` |

Every customer's email is `firstname.lastname@example.com`. All emails and phone numbers are fictional.

## Demo payments (nothing real is charged)

| Method | Succeeds | Declined |
|---|---|---|
| UPI | any valid ID, e.g. `priya@okaxis` | `fail@demo` |
| Card | `4242 4242 4242 4242`, any future expiry, any CVV | `4000 0000 0000 0002` |
| Cash on Delivery | Confirmed immediately; marked paid on delivery | – |

**Coupons to try:** `WELCOME10`, `FLAT1000`, `FESTIVE15`, `SILVER20`, `FIRSTBUY500`, `SHIP99`, `BRIDAL5000`. `GOLDRUSH8` (usage limit reached), `DIWALI2025` (expired) and `NEWYEAR27` (not started yet) show the error cases.

**Order tracking:** with no admin to ship orders, the API moves new orders one step forward every 2 minutes (`DEMO_ORDER_PROGRESSION_MINUTES`). Open an order and watch it go Confirmed → Processing → Shipped → Out for Delivery → Delivered.

**Forgot password:** the demo shows the reset link on screen instead of emailing it.

## Run with Docker (simplest)

Requires Docker Desktop.

```bash
cp .env.example .env          # then set JWT_SECRET to a long random string
docker compose up -d --build  # first start migrates and seeds the database
# open http://localhost:8080
docker compose logs -f api    # follow API logs
docker compose down           # stop (data is kept in the db-data volume)
docker compose down -v        # stop and delete the database
```

## Run locally (without Docker)

Requires Node 20+ and PostgreSQL 15+.

```bash
# 1. Database: create a database and user, e.g.
#    createdb swarnika   (and swarnika_test for the test suite)

# 2. API
cd backend
cp .env.example .env            # set DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate deploy       # create tables
npm run db:seed                 # load demo data (re-runnable: resets the data)
npm run dev                     # http://localhost:4000

# 3. Website (new terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173 (proxies /api and /media to :4000)
```

On the development machine this project was built on, an isolated PostgreSQL cluster lives in `.pgdata/` on port **5433** (user `swarnika`, password `swarnika_dev`). Start it with:

```bash
pg_ctl -D .pgdata -o "-p 5433" -l .pgdata/server.log start
```

## Scripts

| Where | Command | What it does |
|---|---|---|
| backend | `npm run dev` | API with reload |
| backend | `npm run build` / `npm start` | Compile to `dist/` and run |
| backend | `npm run db:migrate` | Create a new migration from schema changes (development) |
| backend | `npm run db:deploy` | Apply migrations |
| backend | `npm run db:seed` | Reset and seed demo data |
| backend | `npm test` | Integration tests against `swarnika_test` (from `.env.test`) |
| frontend | `npm run dev` / `npm run build` / `npm run preview` | Dev server / production build / serve the build |
| frontend | `npm test` | Unit tests |

`backend/.env.test` points at the test database:

```
DATABASE_URL="postgresql://swarnika:swarnika_dev@localhost:5433/swarnika_test?schema=public"
JWT_SECRET="test-secret-test-secret-test-secret-1234"
NODE_ENV=test
DEMO_ORDER_PROGRESSION_MINUTES=0
```

## What's included

**Pages (all backed by the API and database):** home (hero carousel, categories, featured, best sellers, trending, new arrivals, promo banners, customer reviews, newsletter) · product listing and search (category, brand, metal, price, rating, gender, stock and offer filters; six sort orders; pagination; shareable URLs) · categories · product details (gallery with zoom, purity/size options with live stock, quantity, add to bag / buy now, wishlist, specifications, reviews with a write form, related products) · shopping bag (guest bag in the browser, merged at login; coupons; shipping; GST breakdown) · wishlist (move to bag) · register / login / forgot and reset password · profile and password change · address book · checkout (address, delivery speed, payment method, notes) · payment (UPI or card, with retry) · order confirmation · my orders (status filters) · order details with a live tracking timeline and cancellation · track an order · contact (saved to the database) · about · privacy policy · terms · 404.

**Database (22 tables):** users, revoked_tokens, categories, brands, products, product_images, product_variants, inventory, carts, cart_items, wishlists, wishlist_items, addresses, coupons, orders, order_items, order_status_history, payments, reviews, banners, newsletter_subscribers, contact_messages. Foreign keys, unique constraints, indexes and created/updated timestamps throughout. See [backend/prisma/schema.prisma](backend/prisma/schema.prisma).

## Project layout

```
new-ecommerce/
├── backend/     API: src/modules/<area>/{routes,controller,service,schema}, prisma/, tests/
├── frontend/    Website: src/{api,store,components,pages,lib}
├── docs/        API.md, TESTING_REPORT.md
├── docker-compose.yml, .env.example
├── ZINGER_ANALYSIS_REPORT.md   analysis of the original Zinger Ecomm project
└── PROJECT_PROGRESS.md         phase tracker
```

## Documentation

- [docs/API.md](docs/API.md): every endpoint, its parameters and error codes
- [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md): what was tested and the results
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md): colours, type, spacing, components, motion and accessibility rules
- [ZINGER_ANALYSIS_REPORT.md](ZINGER_ANALYSIS_REPORT.md): how Zinger works and what this project changes

> Swarnika is a demo. All products, people, orders and payments are fictional.
