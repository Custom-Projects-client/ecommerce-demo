# Swarnika REST API

Base URL: `/api` (in development, `http://localhost:4000/api`, or through the website at `http://localhost:5173/api`).

## Conventions

- **Format:** JSON in and out. Prices are whole Indian Rupees and include GST.
- **Authentication:** `POST /auth/login` or `/auth/register` sets an httpOnly cookie, `swarnika_token`, and also returns `token` in the body. Send either the cookie or `Authorization: Bearer <token>`. 🔒 marks endpoints that need it.
- **IDs:** product, category and order routes accept either the id or the human-readable value (product/category **slug**, order **number**).
- **Pagination:** `?page=1&limit=12`. Responses include `pagination: { page, limit, total, totalPages }`.
- **Errors:** every error has this shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Enter a valid email address", "fields": [{ "path": "email", "message": "Enter a valid email address" }] } }
```

| Status | Meaning |
|---|---|
| 200 / 201 / 204 | OK / created / no content |
| 400 | Business rule failed, e.g. `OUT_OF_STOCK`, `INVALID_COUPON`, `EMPTY_CART`, `NOT_CANCELLABLE` |
| 401 | Not logged in, or the token is invalid or revoked |
| 404 | Not found, including another customer's resources |
| 409 | Conflict, e.g. duplicate account or duplicate review |
| 422 | Validation failed; `fields` lists each problem |
| 429 | Too many auth attempts (30 per 15 minutes) |

---

## Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{ firstName, lastName, email, phone, password }` | Returns 201 with `{ user, token }`. Phone is a 10-digit Indian mobile (+91 optional). Password is 8+ characters with a letter and a number. Creates an empty cart and wishlist |
| POST | `/auth/login` | `{ identifier, password }` | `identifier` is an email address or mobile number |
| POST | `/auth/logout` | – | Returns 204. Revokes the token server-side and clears the cookie |
| GET 🔒 | `/auth/me` | – | `{ user }` |
| POST | `/auth/forgot-password` | `{ email }` | **Demo:** returns `demoResetToken` instead of sending an email. Unknown emails get the same message with `demoResetToken: null` |
| POST | `/auth/reset-password` | `{ token, password }` | The token is single-use and valid for 30 minutes |

## Products

| Method | Path | Notes |
|---|---|---|
| GET | `/products` | List with filters (below). Returns `{ items, pagination, facets: { brands, metals, price } }` |
| GET | `/products/featured?type=featured\|trending\|bestsellers\|new&limit=8` | Homepage rails |
| GET | `/products/search?q=&limit=6` | Search suggestions: `{ products, categories }` |
| GET | `/products/:idOrSlug` | Full details: images, variants with `stock` and `stockStatus`, specifications, `ratingBreakdown`, `related` |
| GET | `/products/:idOrSlug/reviews?page&limit` | Paginated reviews |
| POST 🔒 | `/products/:idOrSlug/reviews` | `{ rating 1–5, title, comment }`. Returns 201. One review per customer per product (409 for a second). Updates the product's rating. `isVerifiedPurchase` is set if the customer has a delivered order containing it |

**`GET /products` query parameters**

| Param | Example | Meaning |
|---|---|---|
| `q` | `jhumka` | Matches name, description, metal, SKU, tags, brand and category |
| `category` | `rings,earrings` | Category slugs, comma-separated |
| `brand` | `noor-diamonds` | Brand slugs, comma-separated |
| `metal` | `Rose Gold` | Comma-separated |
| `gender` | `WOMEN` | `WOMEN` / `MEN` / `KIDS` (also includes `UNISEX` products) |
| `minPrice`, `maxPrice` | `10000`, `50000` | ₹, inclusive |
| `minRating` | `4` | |
| `inStock` | `true` | At least one variant in stock |
| `onSale` | `true` | Price below MRP |
| `sort` | `price_asc` | `relevance` (default), `newest`, `price_asc`, `price_desc`, `popular`, `rating` |
| `page`, `limit` | `1`, `12` | `limit` ≤ 48 |

## Categories, brands, content

| Method | Path | Notes |
|---|---|---|
| GET | `/categories` | All categories with `productCount` |
| GET | `/categories/:idOrSlug` | One category |
| GET | `/categories/:idOrSlug/products` | Same filters as `/products`, scoped to the category |
| GET | `/brands` | All brands with `productCount` |
| GET | `/banners?placement=HERO\|PROMO` | Active banners |
| GET | `/home` | Everything the homepage needs: banners, categories, the four product rails, top reviews |
| POST | `/newsletter` | `{ email }`. Returns 201 for a new subscriber, 200 if already subscribed |
| POST | `/contact` | `{ name, email, phone?, subject, message }`. Returns 201 with a `reference` |
| GET | `/coupons` | Coupons usable right now (active, started, not expired, not exhausted) |
| POST | `/coupons/validate` | `{ code, subtotal? }`. Uses the logged-in cart's subtotal when `subtotal` is omitted. Returns `{ valid, discount, message? }` |

## Cart 🔒

Every cart response is the full cart snapshot: `{ cart: { items, coupon, shippingMethod, shippingOptions, totals: { subtotal, discount, shippingFee, taxAmount, total, itemCount, savings }, hasIssues } }`. Prices and stock are checked live on every read.

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/cart?shipping=STANDARD\|EXPRESS` | – | Totals for the chosen shipping method |
| POST | `/cart` | `{ variantId \| productId, quantity=1 }` | Returns 201. Adds to an existing line if present. `productId` uses the default variant. Limited to stock and 10 per line |
| PUT | `/cart/:itemId` | `{ quantity }` | |
| DELETE | `/cart/:itemId` | – | |
| DELETE | `/cart` | – | Clears the items and coupon |
| POST | `/cart/merge` | `{ items: [{ variantId, quantity }] }` | Merges a guest (browser) bag after login, capped at stock. Unknown variants are skipped |
| POST | `/cart/coupon` | `{ code }` | Case-insensitive. 400 `INVALID_COUPON` gives the reason (expired, minimum not met, limit reached…) |
| DELETE | `/cart/coupon` | – | |

**Pricing rules:** standard shipping is ₹99, or free when the discounted subtotal is ₹5,000 or more. Express is ₹249. GST (3%) is included in prices and reported as `taxAmount`.

## Wishlist 🔒

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/wishlist` | – | `{ wishlist: { items: [{ id, addedAt, product }], productIds } }` |
| POST | `/wishlist` | `{ productId }` | Returns 201. Adding the same product twice has no effect |
| DELETE | `/wishlist/:productIdOrItemId` | – | |
| POST | `/wishlist/:productIdOrItemId/move-to-cart` | `{ variantId? }` | Adds to the bag (default variant unless given) and removes from the wishlist. Returns `{ wishlist, cart }` |

## Customer 🔒

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/customers/profile` | – | `{ user, stats: { orderCount, wishlistCount, addressCount } }` |
| PUT | `/customers/profile` | `{ firstName, lastName, phone, dateOfBirth? }` | 409 if the phone number belongs to another account |
| PUT | `/customers/password` | `{ currentPassword, newPassword }` | |
| GET | `/customers/addresses` | – | `{ items, states }` (the list of Indian states and union territories) |
| POST | `/customers/addresses` | `{ fullName, phone, line1, line2?, landmark?, city, state, pincode, type, isDefault }` | Returns 201. The first address becomes the default. Only one default at a time |
| PUT | `/customers/addresses/:id` | same as POST | |
| POST | `/customers/addresses/:id/default` | – | |
| DELETE | `/customers/addresses/:id` | – | If the default is deleted, the oldest remaining address becomes the default |

## Orders 🔒

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/orders` | `{ addressId, paymentMethod: COD\|UPI\|CARD, shippingMethod?, notes? }` | Returns 201. Places an order from the cart **in one transaction**: checks and decrements stock, claims the coupon, snapshots the address, writes items and status history, clears the cart. **COD** → `CONFIRMED` with a pending COD payment. **UPI/CARD** → `PENDING` until paid |
| GET | `/orders?page&limit&status` | – | The customer's orders, newest first, with preview items |
| GET | `/orders/:idOrNumber` | – | Full order: `items`, `payments`, `history`, `tracking[]` (six steps with `done`/`current`/`at`), `canCancel`, `canPay` |
| POST | `/orders/:idOrNumber/cancel` | `{ reason? }` | Allowed while Pending, Confirmed or Processing. Restocks inventory, returns the coupon use, and marks paid orders `REFUNDED` |

Order number format: `SWN-YYMMDD-XXXXX`. Status flow: `PENDING → CONFIRMED → PROCESSING → SHIPPED → OUT_FOR_DELIVERY → DELIVERED`, or `CANCELLED`.

**Demo fulfilment:** the store has no admin side, so the API moves orders placed in the last 24 hours forward one step every `DEMO_ORDER_PROGRESSION_MINUTES` (default 2). Cash on Delivery is marked paid on delivery.

## Payments 🔒 (simulated)

| Method | Path | Body |
|---|---|---|
| POST | `/payments/demo` | UPI: `{ orderId, method: "UPI", upiId }` · Card: `{ orderId, method: "CARD", card: { number, expiry: "MM/YY", cvv, name } }` |

- Always returns 200 with `{ success, payment, order }`. A declined payment is a valid outcome, so the response has `success: false` rather than an error status.
- **Declined on purpose:** UPI ID `fail@demo`, or card `4000 0000 0000 0002`. Any other valid UPI ID, or a Luhn-valid unexpired card (e.g. `4242 4242 4242 4242`), succeeds.
- Success → payment `PAID`, order `CONFIRMED`. Failure → payment `FAILED`; the order stays `PENDING` and can be retried with either method.
- Only the card brand and last four digits are stored. Full card numbers and CVVs are never saved.

## Media

`GET /media/product/:shape/:metal/:view/:seed.svg`, `/media/category/...`, `/media/banner/:theme.svg`, `/media/brand/:slug.svg`: SVG illustrations generated on the fly and cached for 7 days.

## Health

`GET /api/health` → `{ status: "ok" }`. It also checks the database connection.
