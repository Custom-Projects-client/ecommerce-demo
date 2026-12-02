# Swarnika Design System

The tokens live in [frontend/tailwind.config.js](../frontend/tailwind.config.js) and the component classes in [frontend/src/index.css](../frontend/src/index.css). Use those tokens and classes. Raw hex values and one-off sizes should not appear in components.

## Principles

1. **The product is the colour.** The interface is neutral, warm stone, so gold, diamond and enamel carry the colour.
2. **One accent, used sparingly.** Oxblood marks brand moments: offers, discounts, a saved wishlist item. Primary actions are ink black.
3. **Hierarchy through type and space**, not through boxes, gradients or shadows.
4. **Calm motion.** Short, eased transitions that confirm an action. Nothing loops or competes for attention. `prefers-reduced-motion` turns all motion off.
5. **Mobile is designed, not shrunk.** Thumb-reach navigation, sticky purchase bars, bottom sheets and swipeable galleries.

## Colour

| Token | Value | Use |
|---|---|---|
| `ivory` | `#FAF9F7` | Page background |
| `ivory-100` | `#F4F2EE` | Image wells, subtle fills, hover |
| `ivory-200` | `#E7E3DD` | Hairline borders, dividers |
| `ivory-300` | `#D6D1C9` | Input and control borders |
| `white` | `#FFFFFF` | Cards, header, footer |
| `ink` | `#1A1714` | Text, primary buttons, selected states |
| `ink-soft` | `#4F4842` | Secondary text |
| `ink-muted` | `#6F6760` | Tertiary text, captions (4.9:1 on white, passes AA) |
| `maroon-700` / `-800` | `#5E2133` / `#4C1A29` | Brand accent: offers, discount text, wishlisted heart |
| `maroon-50` | `#F8F1F2` | Accent tint behind discount labels |
| `gold-500` | `#A9854A` | Rating stars only |
| `success` / `danger` | `#1E7A4C` / `#B42318` | Status, validation |

Order statuses use soft tinted pills with a 1px ring: amber = pending, sky = confirmed or processing, indigo = shipped, emerald = delivered or paid, red = failed, stone = cancelled or refunded.

**Contrast:** body text (ink on ivory) is 16:1, secondary text 8.6:1, muted text 4.9:1. White on ink buttons is 16:1. All pass WCAG AA.

## Typography

| Role | Font | Spec |
|---|---|---|
| Display / headings | **Manrope** 600–700 | `display-xl` 64/1.02 −3.5% · `display-lg` 48/1.06 −3% · `display-md` 36/1.1 −2.5% · `display-sm` 28/1.15 −2% |
| UI and body | **Inter** 400–600 | Body 15/1.6 · small 13–14 · captions 11–12 |
| Eyebrow | Inter 600 | 12px, uppercase, +16% tracking, `ink-muted` |
| Numbers | Inter `tabular-nums` | All prices and counts, so columns align |

Page titles use `display-sm` on mobile and `display-md` on desktop. Hero headlines use up to `display-xl`. Card and section-panel headings are 16–18px. The wordmark is Manrope 700, uppercase, +18% tracking.

## Spacing and layout

- 4px base grid (Tailwind spacing scale).
- Page container: max 1320px, gutters of 16 / 24 / 40px (mobile / tablet / desktop).
- Vertical rhythm on the homepage: 96px between sections (`mt-24`), 112px around the story band.
- Product grids: 2 columns on mobile, 3 from 768px, 4 from 1280px. Gap 12–20px horizontally, 32px vertically.
- Breakpoints: `sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1440`. `lg` switches to the desktop navigation.

## Shape and elevation

| Token | Value | Use |
|---|---|---|
| `rounded-lg` | 10px | Buttons, inputs, option selectors |
| `rounded-xl` | 12px | Product images, small panels |
| `rounded-2xl` | 16px | Cards, hero media, sheets |
| `rounded-full` | – | Icon buttons, pills, badges on images |
| `shadow-card` | 1px, 4% | Resting cards and inputs (paired with a hairline border) |
| `shadow-lift` | 16/40px, 22% | Hover, mega-menu |
| `shadow-pop` | 24/64px, 35% | Drawers, modals, dropdowns, toasts |

## Components

| Component | Spec |
|---|---|
| **Buttons** | `.btn-primary` (ink), `.btn-outline` (white, stone border), `.btn-ghost` (text), `.btn-gold` (oxblood, brand moments only). Height 40px; `.btn-lg` 48px. Press feedback `scale(0.98)` |
| **Icon button** | `.icon-btn`: 40px circle, hover fill `ivory-100`, icons at 1.6 stroke |
| **Input** | `.input`: 44px, 10px radius, stone border; ink border plus 4px soft ring on focus; `.input-error` for invalid fields; `.label` 13px/500 |
| **Option selector** | 44px pill-rectangles. Selected = ink fill. Unavailable = diagonal strike, still selectable so the shopper can see why |
| **Product card** | 4:5 image well, crossfade to the second image on hover, at most one badge (New / Sold out), wishlist heart top-right, quick-add revealed on hover (always visible on touch). Text: brand eyebrow, rating, name (2 lines), price · MRP · discount |
| **Cards / panels** | `.card`: white, hairline border, `shadow-card`, 16px radius |
| **Chips** | Filter chips are rounded-full with a stone border and close icon. Status pills are tinted with a ring |
| **Navigation** | Desktop: sticky translucent bar with a hairline border on scroll, "Jewellery" mega-menu (category grid + feature tile), inline search with suggestions. Mobile: centred wordmark, menu / search / bag; bottom tab bar (Home, Shop, Wishlist, Account) |
| **Feedback** | Add to bag → confirmation drawer (item, subtotal, View bag / Checkout). Wishlist → heart "pop" plus a toast. Errors → toast or inline alert with field messages |
| **States** | Skeletons match the final layout (cards, hero). Empty states: outline icon tile, title, one sentence, 1–2 actions. Errors: retry action |

**Icons:** [Lucide](https://lucide.dev), 1.5–1.75 stroke for UI and 2–2.5 for confirmation ticks. Sizes 16 / 18 / 21px.

## Motion

| Token | Duration / easing | Use |
|---|---|---|
| `fade-in` | 250ms ease-out | Route changes, dropdowns, backdrops |
| `fade-up` | 400ms `cubic-bezier(.22,1,.36,1)` | Hero copy, modal (desktop), confirmation tick |
| `slide-up` | 320ms, same curve | Bottom sheets (filters, bag drawer, modals on mobile) |
| `slide-left` | 320ms, same curve | Mobile menu |
| `pop` | 350ms | Wishlist heart |
| Image hover | 500–700ms ease-out, scale ≤ 1.04 | Cards, category tiles |

## Imagery

Product images are studio-style renders generated by the API (`/media/...`): a seamless warm sweep, soft key light, floor reflection, contact shadow and specular highlights. Three views per product: front, macro detail, and styled on a tinted plinth. Hero and collection images are editorial still lifes (silk drape, stone plinth, window light). All images use fixed aspect ratios (4:5 cards and galleries, 4:5 or 16:11 hero), so layouts never shift. Real photography can replace any URL in the database without code changes.

## Banners and image positioning

All banner, collection and category images use one rule: `.banner-image`, which is `display:block; width/height:100%; object-fit:cover; object-position:center center`. Background images use `.banner-bg` (`center center`, `cover`, `no-repeat`). Banners render through `<BannerImage>` ([frontend/src/components/BannerImage.tsx](../frontend/src/components/BannerImage.tsx)):

- **The frame owns the aspect ratio** (e.g. `aspect-[4/5] md:aspect-[4/3]`), so images never stretch and the layout never shifts.
- **Art direction:** banner artwork exists in two compositions, portrait 1200×1400 and wide 1920×1080 (`?layout=wide`). Set `wideFrom="md" | "lg"` and a `<picture>` serves the wide art from that breakpoint up and portrait art below it.
- **Subject-centred artwork:** each scene places the piece and plinth so their visual centre sits exactly at 50%/50%. A centre crop keeps the subject at every ratio from 21:9 to 9:16 (verified with a crosshair test sheet).
- **Text never sits on the subject.** Promotional copy goes in its own column (wide promo, hero) or below the image (collection tiles). Floating UI such as the hero spotlight card sits in a corner, clear of the centre.

| Slot | Mobile | Tablet | Desktop |
|---|---|---|---|
| Hero | 4:5 portrait | 4:3 portrait art | 6:7 / 7:8 portrait art |
| Featured collection (wide promo) | 4:3 portrait art | 16:9 portrait art | fills its column, **wide** art |
| Offer pair | 4:5 portrait art | 4:3 **wide** art | 4:3 **wide** art |
| Category tiles | 1:1 | 1:1 | 1:1 |
| Newsletter / About / Auth aside | 16:10 / 4:3 / – | fills column | fills column |

## Night palette and art direction

Premium moments use a dark "vitrine" surface `#0E0B0A` with white text at 100 / 70 / 45% opacity: the hero, the collections band, the newsletter and the footer. They alternate with the light ivory content sections, so the page has rhythm instead of uniform rows. Banner art has a matching `tone=dark` variant: spotlit pieces on dark stone.

**Focal points.** Banner art is subject-centred (`object-position: center`) everywhere except the desktop hero. Its `layout=hero` composition deliberately places the subject at **68% across** (`HERO_FOCAL_X` in the API), leaving the left third clear for the headline, and the frontend sets `object-position: 68% 50%` to match. Below 1024px the hero uses centred portrait art, with the copy **below** the image, never on top of it.

## Responsive rules (enforced by the QA audit)

- Breakpoints tested: **320, 375, 425, 768, 1024, 1200, 1440, 1920**. Extra Tailwind steps `min-[375px]` and `min-[425px]` handle small phones.
- Every responsive layout grid declares `grid-cols-1` on mobile and `[&>*]:min-w-0`. Without it, an implicit grid column grows to its widest content and silently widens the mobile layout viewport.
- Touch targets are **at least 40×40px** below 1024px: icon buttons, wishlist hearts, gallery dots, pills, inline actions and form controls.
- Fluid type: section titles use `clamp(1.75rem, 1.2rem + 2.2vw, 3rem)`; the hero headline uses `clamp(2.4rem, 1.6rem + 3.6vw, 4.75rem)`.
- Product cards reserve two title lines and a fixed status line, so cards in a row always align.

## Accessibility checklist (applied)

- Visible focus ring (2px ink, offset) on every interactive element; skip-to-content link
- All icon-only buttons have `aria-label`; toggles use `aria-pressed` or `aria-expanded`; tabs use `role="tab"` with `aria-selected`
- Forms have labels, inline error text and `autocomplete` hints; numeric fields use `inputMode="numeric"`
- Touch targets ≥ 40px (44px for form controls and selectors)
- Colour is never the only signal: stock uses a dot plus text, unavailable options a strike plus label
- Motion respects `prefers-reduced-motion`
