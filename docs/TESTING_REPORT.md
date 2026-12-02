# Testing Report — Swarnika demo store

Run on 2 December 2026 on Windows 11, Node 26.4, PostgreSQL 17.10.

## Summary

| Check | Command | Result |
|---|---|---|
| Backend typecheck | `cd backend && npm run typecheck` | ✅ No errors |
| Backend production build | `npx tsc -p tsconfig.build.json` → `node dist/src/server.js` | ✅ Builds. Compiled server answered `/api/health` and `/api/products` |
| Database migration | `npx prisma migrate dev` / `migrate deploy` | ✅ `20261202061638_init` applied |
| Database seed | `npm run db:seed` | ✅ About 2–3 s. Re-runnable. `--if-empty` correctly skips a populated database |
| Backend integration tests | `cd backend && npm test` | ✅ **45 / 45 passed** (4 files) |
| Frontend typecheck + build | `cd frontend && npm run build` | ✅ 1,667 modules; 432 kB JS (133 kB gzipped), 42 kB CSS |
| Frontend unit tests | `cd frontend && npm test` | ✅ **4 / 4 passed** |
| End-to-end through the web proxy | curl against `localhost:5173/api` | ✅ (see §3) |
| Scripted browser click-through | Headless Chrome via DevTools protocol, desktop 1440 px and mobile 390 px | ✅ (see §4) |
| `docker compose config` | | ✅ Valid. A missing `JWT_SECRET` is rejected |
| `docker compose up --build` | | ⚠️ **Not run.** The Docker daemon (Docker Desktop) was not running on the test machine |

## 1. Backend integration tests (Vitest + Supertest)

The tests run against a dedicated `swarnika_test` database, which is migrated and seeded fresh before each run. The setup refuses to run against any database whose name doesn't contain `_test`.

| File | Tests | Covers |
|---|---|---|
| `auth.test.ts` | 7 | Registration (normalised email and phone, bcrypt hash, cart and wishlist created, httpOnly cookie); duplicate email/phone → 409; field-level validation → 422; login by email or phone; identical error for unknown user and wrong password; `/me` with cookie or bearer token; logout revokes the token; forgot → reset → token can't be reused → new password works |
| `catalog.test.ts` | 14 | Pagination without overlap; filters (category, brand, price, metal, stock, on sale); price and rating sorts; facets; search by name, brand, category, plus suggestions; featured rails; details by slug or id with variants, specs and related products; 404s; reviews (login required, validation, duplicate → 409, rating recalculated); category counts add up to 100; banners, home feed, newsletter, contact; only valid coupons listed; SVG media |
| `cart-customer.test.ts` | 13 | Login required; add, increment, update and remove with exact totals (GST and shipping rules); add by productId uses the default variant; out-of-stock, insufficient-stock and over-maximum cases rejected; another customer's cart items → 404; coupons (under minimum, invalid, expired, exhausted, valid, `/coupons/validate`); free vs express shipping; guest-cart merge capped at stock; cart saved in the database; wishlist add (repeat-safe), move to cart, remove; profile update and phone clash; password change; address CRUD with a single default and default hand-over; address validation; another customer's address → 404 |
| `orders.test.ts` | 11 | Empty cart, foreign address and bad payment method rejected; COD order (number format, CONFIRMED, totals match the cart, inventory decremented, payment record, cart cleared); coupon applied and its usage counted; UPI decline → card validation (Luhn, expiry) → card success → paying twice blocked → no card number or CVV stored; cancel paid order → restock + refund; delivered order can't be cancelled; order list newest first, other customers can't see it; **oversell protection** (stock drops between cart and checkout → rejected, no partial decrement); demo fulfilment moves an order step by step to Delivered and marks COD paid |
| | | **Database integrity:** no orphaned order items or payments, every variant has inventory, every product has images and variants; seeded minimums met (30 customers, 15 categories, 10 brands, 100 products, 50 orders, 30+ reviews, 10 coupons, 5+ banners); all 7 order statuses present; each product's price equals its cheapest variant |

## 2. Seeded data (verified by row counts)

| Table | Rows | Table | Rows |
|---|---|---|---|
| users (customers) | 30 | orders | 50 |
| categories | 15 | order_items | 83 |
| brands | 10 | payments | 47 |
| products | 100 | reviews | 194 |
| product_images | 300 | coupons | 10 |
| product_variants | 254 | banners | 6 |
| inventory | 254 | addresses | 46 |

Orders by status: Delivered 18, Shipped 6, Out for Delivery 4, Processing 5, Confirmed 6, Pending 4, Cancelled 7. Payment methods: COD, UPI and card. Payment statuses: Paid, Pending, Failed and Refunded.

## 3. End-to-end API flow through the web proxy

Logged in as the demo customer, through `localhost:5173` (the Vite proxy, so the same-origin cookie path is exercised):

1. Login → cookie stored → saved cart loaded (2 seeded items)
2. Added a variant → 3 items
3. Applied `FLAT1000` → ₹1,000 discount
4. Placed an EXPRESS order by UPI → `PENDING`, total ₹1,62,239 (₹1,62,990 − ₹1,000 + ₹249 ✔)
5. Demo UPI payment → `CONFIRMED` / `PAID`
6. Order appears first in My Orders. Cart is empty
7. With the dev server running, the order-progression job then moved it Confirmed → Processing → Shipped on its own

## 4. Browser click-through (real UI, headless Chrome)

**Desktop 1440 px:** log in through the form → header shows "Hi, Priya" → product page, choose the 22" length (variant line updates) → Add to bag (toast + badge = 1) → checkout → choose Cash on Delivery and add a note → Place order → confirmation with order number → Track this order → timeline shows all 6 steps → Cancel order → modal → order shows Cancelled.

**Mobile 390 px (device emulation):** add to bag as a guest (saved in localStorage) → guest bag page → "Log in to check out" → register a new account → arrive at /checkout with the guest bag **merged** and local storage cleared → add an address inside checkout → place a UPI order → pay with `fail@demo` → "Payment failed… items are still reserved" → switch to card, demo success → "Thank you for your order" with the VISA •••• 4242 receipt → save a product to the wishlist → wishlist shows it → write and publish a 4★ review → search "jhumka" → 1 result.

On every page checked (home, listing, product, guest bag, checkout, payment, confirmation), the page is never wider than the viewport at 390 px.

## 5. Issues found during testing and fixed

| Issue | Fix |
|---|---|
| Product-page image stretched to the height of the details column | Gallery is pinned to the top and sticky |
| Cancelled COD order labelled "Payment failed" | Shows "Not charged", and the payment line shows "Cancelled" |
| Checkout's delivery estimate counted calendar days while the order counted business days (one-day mismatch) | Shared business-day calculation |
| Seed produced "2th Floor" in addresses | Proper ordinals |
| `onSale` filter first written with an invalid query | Compares price with MRP column-to-column; covered by a test |

## 6. Redesign verification (enterprise UI/UX pass)

- Design review screenshots of 12 pages at 1440px desktop and 390px mobile (device emulation): home, listing, product, bag, checkout, orders, order details, wishlist, account, categories, about, empty search. **No page is wider than the viewport.**
- Issues found in review and fixed: every card in the "Best sellers" tab carried a "Bestseller" badge (badges limited to New / Sold out); the "New" rating placeholder clashed with the New badge (removed); the product gallery was narrower than the details column (rebalanced); the wishlist button by Add to bag was undersized; mobile rail tab labels wrapped (single line, scrollable); collection cards stacked into a long column on mobile (now a swipe row).
- UI flows re-run after the redesign. Desktop: login → option → add to bag → COD checkout → confirmation → tracking → cancel ("Not charged"). Mobile: guest bag → register → merge → address → UPI decline → card success → wishlist → search. Plus the add-to-bag confirmation drawer (contents and View bag link) and review publishing.
- Builds and tests after the redesign: frontend build ✅ (138 kB gzipped JS), 4/4 frontend tests, 45/45 backend tests.

## 7. Homepage redesign and banner alignment

- **Banner artwork centring:** crosshair test sheet, 4 themes × 5 frame ratios (21:9, 16:9, 1:1, 4:5, 9:16) with `cover` + `center`. The subject is centred horizontally in all 20 frames and the piece-plus-plinth group stays on the vertical centre line, so it is never cropped out.
- **Rendered audit (in-browser, computed styles)** on the homepage at 1920 / 1440 / 1280 / 768 / 390 px: 15 banner and category images per width, all `object-fit: cover` and `object-position: 50% 50%`, all filling their frames. Wide art is served at ≥ md/lg (3 at desktop, 2 at tablet, 0 on mobile). No horizontal overflow at any width. 24 product cards render from the API. 0 broken images.
- **Same audit on other pages** (login aside, About hero, all-categories tiles, mega-menu feature tile) at desktop and mobile: all centred.
- **Review fixes:** repeated "New" badges in New arrivals; duplicate ratings in Best sellers; the review summary claimed an average of hand-picked 5★ quotes, so it now uses a count-weighted average across every product shown; Trending showed 8 cards on mobile (now 4, 8 on desktop).
- **Regression:** all three UI flows passed again (login → option → bag → COD → tracking → cancel; guest bag → register → merge → UPI decline → card success → wishlist → review → search; add-to-bag drawer → bag → review). 45/45 backend tests, frontend build ✅.

## 8. Final redesign — responsive QA audit

An automated in-browser audit ran **15 pages × 8 widths (320, 375, 425, 768, 1024, 1200, 1440, 1920 px) = 120 renders**, logged in. Pages: home, products, category, product, bag, wishlist, checkout, account, orders, addresses, categories, about, contact, login, register. Each render checked: layout viewport equals the device width; no element extends past the viewport outside an intentional scroller; no text overflowing its box; no touch target under 40×40px (touch widths); no broken images.

| Pass | Result |
|---|---|
| First run | Desktop (1024–1920) clean. 320–768: undersized targets on 10 pages (wishlist hearts 36px, gallery dots 6px, remove buttons, filter pills, address actions, password toggle, PIN input) |
| Second run | Targets fixed. A deeper check found the **layout viewport silently widened at 320px** on product (360px), bag (332px) and wishlist (334px). Cause: implicit grid columns growing to min-content. Fixed with explicit `grid-cols-1` and `min-w-0` on 7 layout grids, plus a smaller wishlist image on narrow phones |
| Final run | **All 120 renders clean** |

Also fixed during visual review: hero slides overflowing the full-bleed hero on desktop (1462px on a 1440 viewport), and landscape collection tiles showing portrait art (subject cropped), which now get wide art from md up.

Regression after the redesign: 3 UI flows, 37 steps, 0 failures (desktop COD checkout → tracking → cancel; mobile guest bag → register → merge → UPI decline → card success → wishlist → review → search; bag drawer → bag → review). 45/45 backend tests, 4/4 frontend tests, production build ✅.

## 9. Known limitations

- Docker images were **not built** on the test machine (Docker Desktop not running). The compose file validates, and the containers run the same steps verified above: `migrate deploy`, seed `--if-empty`, compiled server, and nginx serving the Vite build. Run `docker compose up -d --build` to verify.
- Payments, the password-reset email and order fulfilment are simulated by design. There is no admin side, as specified.
- No lint tool beyond strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`).
- The JS bundle isn't code-split (133 kB gzipped). Splitting routes with lazy loading would be the next optimisation.
