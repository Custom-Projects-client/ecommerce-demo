# Zinger Ecomm — Analysis Report

Analysis of the existing Zinger Ecomm source (`zinger-ecomm/zinger-ecomm`), done by reading the code. It informs the design of the new, independent demo store in this folder (`new-ecommerce`).

## 1. What the repository actually contains

**The repository contains only the customer-facing frontend.** There is no backend source, database schema, migration, admin panel, test or Docker file in it. The backend is a separate, closed system (a jewellery-retail ERP by Rasi Infotech) that the frontend calls over HTTPS. Everything below about the backend and database is inferred from the API calls the frontend makes. It is not read from server code.

| Item | Finding |
|---|---|
| App type | Single-page React app built with Create React App (`react-scripts 5`) |
| Business | Online jewellery store: gold/silver/diamond products priced by metal rate × weight |
| Git history | 84 commits on Bitbucket. The README lists 7 visual "templates" modelled on Indian jewellery brands |
| Backend | External REST API. Base URL is hard-coded in `src/utility/UrlConstants.js` (several commented-out hosts, one per client) |
| Database | Not in the repo. Inferred entities are in §5 |
| Admin | None in this repo (the ERP's admin lives elsewhere) |
| Tests | None |
| Deployment | `public/_redirects` (Netlify SPA rewrite, left over from the "Treact" template it was built from). No Docker or CI |
| Environment config | None. No `.env`; URLs and credentials are in source |

## 2. Frontend technology stack

| Concern | Library / version |
|---|---|
| Framework | React 18.3, JavaScript (no TypeScript); a few files contain TS-style annotations that Babel strips |
| Build | Create React App 5 (webpack 5) |
| Routing | `react-router-dom` 6.7, partly still written in v5 style (`Switch`, `history.push`); this broke the build until it was patched |
| Styling | Tailwind CSS 2 via `twin.macro` + `styled-components`, **plus** Bootstrap 5, **plus** a global CSS file |
| State | One React Context (`CartContext`) with a reducer for cart, login flag, branch ID, modal and day-close date |
| Persistence | `localStorage` (`reactjs-localstorage`): token, cart, customer ID, branch ID, order IDs, address, etc. |
| HTTP | `axios` 0.26 (most calls) + `fetch` (some) |
| UI libs | `framer-motion`, `react-elastic-carousel`, `react-responsive-carousel`, `react-image-magnify`, `react-loading-skeleton`, `react-select`, `react-hot-toast` **and** `react-toastify` |
| SEO | `react-helmet` **and** `react-helmet-async` |

## 3. Folder structure

```
src/
  App.js               routes + startup service-account login
  MainLandingPage.js   homepage composition
  api/                 25 modules, one per backend area (axios wrappers)
  components/          ~60 components (headers, footers, modals, sliders, product widgets)
  pages/               ~25 route pages (+ Policies/, CCAVENUE/)
  context/             CartContext
  utility/             UrlConstants, HeaderConfig (localStorage getters/setters), helpers
  styles/, images/
```

## 4. Customer-facing modules and workflows

| Module | Routes / components | How it works |
|---|---|---|
| Homepage | `/` (MainLandingPage) | Carousel of banners (`mobileoffer`), category tiles, gender-based products, best selling, new arrivals, most liked, occasion categories, trending, "shop our exclusive" |
| Product listing | `/ProductList` | Server-side paging through `products/get-product` with a JSON `productFilter` (category, sub-category, type, purity, gender, price, weight). Sorting by weight or price |
| Product details | `/ProductDetails/:id` | Image gallery with magnifier, specifications, a **price breakdown** (see §6), like and wishlist counts, related products, pincode check |
| Categories | header `CategorysMenu`, `ProductCategory`, `ProductType` | Category → sub-category → product type hierarchy, with product counts |
| Search | Header search box | Filters the product list by product name/code |
| Likes / most liked | `/MostLiked` | `products-likes/*`: customers "like" products; a most-liked list |
| Wishlist | `/WishList` | `customer-wishlist/*`; stored on the server, per customer |
| Cart | `/CartPage` | **Client-side only**: kept in `localStorage`; prices recalculated from live data |
| Auth | `LoginModal`, `RegisterModal`, `ForgetPassword` | Login with mobile number + password (`users/authenticate`); signup creates a user and a customer; forgot-password uses SMS OTP (`otpdetail/generateotp/validateotp`) then `users/resetpassword` |
| Addresses | `/AddAddress`, `/ViewAddress` | CRUD via `delivery-address/*`; pincode lookup fills city/state |
| Checkout | `/CheckoutPage` | Creates a sales **estimation**, then a **sale** record, then requests a **CCAvenue** payment link and redirects; an order-status page polls the gateway status afterwards |
| Orders | `/MyPurchase`, `/ProductOrderDetails` | Sales list for the customer; PDF invoice export |
| Order tracking | `TrackingStatus` component | Shows the status of a sale/estimation from `orderstatus` metadata |
| Offers | `/Offers` | Promotional banners + advance-booking items |
| Savings schemes | `/SchemeList`, `/JoinScheme`, `/MyScheme`, `/SchemeDetails`, `Chit`, `TechWallet` | Gold-savings ("chit") plans with monthly instalments paid online (PayG gateway) — a jewellery-ERP feature |
| Appointments | `/BookAnAppointment` | Creates a CRM enquiry for a store visit |
| Referral points | `/ReferralPoints` | Customer referral lookup |
| Content | `/About`, `/Contact`, policy pages | Mostly static text; policy pages embed content from a remote site |

## 5. Backend API (inferred) and data entities

About 90 distinct endpoints are called. They are grouped below by the area of the URL path. The method is mostly GET; filters are passed as JSON in query strings.

| Area | Endpoints (prefix trimmed) | Inferred entity |
|---|---|---|
| Auth / users | `users/authenticate`, `users/signup`, `users/resetpassword`, `users/get-page` | User, Role |
| Customers | `customers/create, get, get-all, update, autosearch`, `customerreferral/get-by-refid` | Customer, Referral |
| Products | `products/get-product`, `products/get`, `products/get-page`, `products/get-status` | Product (code, name, weight, purity, metal type, stones, wastage, making charge, tax list, images, stock status, gender, branch) |
| Catalogue metadata | `products/category/metadata/*`, `subcategory/metadata/get-all`, `type/metadata/*`, `productlabel/metadata/get-page`, `productrate/metadata/*` | Category, SubCategory, ProductType, Label, MetalRate (purity → rate per gram) |
| Engagement | `products-likes/*`, `customer-wishlist/*` | ProductLike, WishlistItem |
| Addresses | `delivery-address/*`, `admin/address/pincode/*` | DeliveryAddress, Pincode hierarchy |
| Sales / orders | `salesestimation/estimation/.../create`, `salesestimation/sales/addsales/create, get-all, ecom-sales-items-list, export-pdf-invoice`, `admin/others/orderstatus/get-all` | Estimation, Sale, SaleItem, OrderStatus |
| Payments | `accounts/onlinePayment/*` (CCAvenue + PayG links and status), `paymentmode/metadata/get-all`, ledgers, financial year, expense category | OnlinePayment, PaymentMode, accounting ledgers |
| Schemes | `savingsscheme/*` | SchemeType, CustomerSaving, ChitPayment |
| CRM / HR | `crm/ems/enquiry/*`, `hr/employeedetails/get-all-domain` | Enquiry, Employee |
| Store config | `admin/corporate/branchdetails/*`, `dayclose/get-all`, `appconfig/get-config-data`, `mobileoffer/get-page`, `otpdetail/*` | Branch, DayClose, AppConfig, Banner, OTP |

## 6. Key business logic

- **Jewellery pricing** (`ProductPriceDetails`): price = metal rate for the purity × net weight + wastage (percentage, pieces, ₹ or mg) + making charge (per gram or fixed) + stone, diamond and platinum totals + hallmark charge, with GST per component (usually 3%).
- **Branch scoping:** at startup the app logs in with a shared service account, takes the first branch from the response, and scopes products, orders and day-close checks to that branch.
- **Order pipeline:** estimation → sale → payment link → redirect to gateway → status check. Orders are only created if the store's day-close for the day is open.
- **Cart:** a JSON array in `localStorage`; nothing is saved on the server until checkout.

## 7. Limitations found

1. **Security:** a service-account username and password are hard-coded in `App.js` and shipped to every browser. Tokens and customer IDs live in `localStorage`. The "remember me" option stores the customer's **plain-text password** in `localStorage`.
2. **No configuration:** API hosts are hard-coded and switched by commenting lines in and out.
3. **No backend in the repo:** you can't run or test the system without the external ERP. When that server is unreachable, every page fails with "Network Error" (seen while setting this project up).
4. **Mixed, outdated libraries:** two CSS frameworks, two toast libraries, two helmet libraries; Tailwind 2 + twin.macro; routing code half-migrated from v5 to v6.
5. **Cart is not saved:** the cart is lost when switching devices or clearing the browser.
6. **Code quality:** about 144 lint warnings (mostly unused variables). Very large components (900+ lines). Business logic mixed into UI files. No TypeScript, tests or error boundaries; errors are logged and re-thrown with no message shown to the user.
7. **Performance:** large client bundles; few loading/empty states; some lists fetch up to 2,000 rows.

## 8. Recommendations used for the new project

| Recommendation | How `new-ecommerce` applies it |
|---|---|
| Own backend and database in the same repo | Express + TypeScript API with PostgreSQL via Prisma, migrations and seed data |
| Configuration through environment | `.env` / `.env.example` for API URL, database URL, JWT secret |
| Secure auth | bcrypt password hashing, JWT in an httpOnly cookie, no credentials in the frontend |
| Saved cart and wishlist | Stored in the database per customer |
| One styling system | Tailwind CSS 3 only |
| Typed, layered code | TypeScript everywhere; routes → controllers → services; Zod validation; central error handler |
| Predictable state | Redux Toolkit slices for auth, cart and wishlist |
| Testable | Vitest + Supertest API tests against a dedicated test database |
| Runs anywhere | Docker Compose for database, API and web |

### Technology changes, explained

- **CRA → Vite:** Create React App is deprecated. Vite builds faster and has first-class TypeScript support. This is a new project, so there is no migration cost.
- **JavaScript → TypeScript:** catches the class of bugs found here (undefined `history`, wrong router API) at build time.
- **Context + localStorage → Redux Toolkit + server state:** the cart and wishlist become server data, and Redux holds the session copy.
- **External ERP → own Express API:** the demo must run on its own, with its own data.

### Deliberately out of scope for the demo

Kept out because the brief asks for a customer shopping demo with no admin side: savings/chit schemes, appointment booking, referral points, branch day-close, accounting ledgers, real payment gateways (replaced by simulated payments), and any admin or management screens. Jewellery-specific ideas that are kept in simplified form: metal purity and size as product **variants**, weight and metal as **specifications**, and GST shown at checkout.
