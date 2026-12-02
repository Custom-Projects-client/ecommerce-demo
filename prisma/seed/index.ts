/**
 * Seeds the Swarnika demo database with a realistic, fully related Indian jewellery catalogue.
 * Deterministic (seeded RNG) and idempotent: every run truncates and rebuilds the data.
 *
 *   npm run db:seed
 */
import bcrypt from 'bcryptjs';
import type { OrderStatus, PaymentMethod, PaymentStatus, Prisma, ShippingMethod } from '@prisma/client';
import { prisma } from '../../src/lib/prisma.js';
import { addBusinessDays, computeTotals, evaluateCoupon, SHIPPING_OPTIONS } from '../../src/lib/pricing.js';
import { generateOrderNumber, STATUS_LABELS } from '../../src/modules/orders/orders.service.js';
import { mediaUrl, type Metal, type Shape } from '../../src/modules/media/media.js';
import {
  BRANDS, BUILDINGS, CATEGORIES, CITIES, CUSTOMERS, DEMO_PASSWORD, LANDMARKS, RATE_PER_GRAM,
  REVIEW_COMMENTS, REVIEW_TITLES, type CategoryDef,
} from './data.js';

// ---------- deterministic randomness ----------
let state = 20261202;
const rand = () => {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
};
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
const shuffle = <T>(arr: T[]) => arr.map((v) => [rand(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const round10 = (n: number) => Math.round(n / 10) * 10;
const slugify = (s: string) => s.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const NOW = new Date();
const daysAgo = (d: number, hours = 0) => new Date(NOW.getTime() - d * 86_400_000 - hours * 3_600_000);

const METAL_SVG: Record<string, Metal> = {
  'Yellow Gold': 'yellow-gold', 'Rose Gold': 'rose-gold', 'White Gold': 'white-gold', Silver: 'silver',
};

function stoneValue(stone: string | undefined, weight: number) {
  if (!stone) return 0;
  const scale = Math.sqrt(weight);
  switch (stone) {
    case 'Diamond': return int(9_000, 26_000) * scale;
    case 'Ruby': case 'Emerald': case 'Sapphire': case 'Navratna': return int(2_500, 9_000) * scale;
    case 'Polki': case 'Kundan': return int(3_000, 8_000) * scale;
    case 'Pearl': return int(600, 2_000) * scale;
    default: return int(300, 1_200);
  }
}

interface VariantSpec { name: string; purity: string; size: string | null; weight: number }

function variantSpecs(cat: CategoryDef, metal: string, stone: string | undefined, baseWeight: number, productName: string): VariantSpec[] {
  const isSilver = metal === 'Silver';
  const goldPurities = stone === 'Diamond' ? ['14K', '18K'] : ['18K', '22K'];
  const w = (x: number) => Math.round(x * 100) / 100;
  switch (cat.variantKind) {
    case 'ring':
      return goldPurities.flatMap((p) =>
        ['10', '13', '16'].map((s, i) => ({ name: `${p} · Size ${s}`, purity: p, size: s, weight: w(baseWeight * (0.94 + i * 0.06)) })),
      );
    case 'bangle': {
      const p = stone === 'Diamond' ? '18K' : '22K';
      return ['2.4', '2.6', '2.8'].map((s, i) => ({ name: `${p} · Size ${s}`, purity: p, size: s, weight: w(baseWeight * (0.95 + i * 0.05)) }));
    }
    case 'chain': {
      const p = metal === 'White Gold' || metal === 'Rose Gold' ? '18K' : '22K';
      return ['18"', '20"', '22"'].map((s, i) => ({ name: `${p} · ${s}`, purity: p, size: s, weight: w(baseWeight * (0.9 + i * 0.1)) }));
    }
    case 'anklet':
      return ['9.5"', '10.5"'].map((s, i) => ({ name: `925 Silver · ${s}`, purity: '925', size: s, weight: w(baseWeight * (1 + i * 0.1)) }));
    case 'coin': {
      const p = productName.includes('22K') ? '22K' : '24K';
      return [1, 2, 5, 10].map((g) => ({ name: `${p} · ${g} g`, purity: p, size: `${g} g`, weight: g }));
    }
    case 'silver':
      return [{ name: '925 Silver · Standard', purity: '925', size: 'Standard', weight: w(baseWeight) }, { name: '925 Silver · Large', purity: '925', size: 'Large', weight: w(baseWeight * 1.6) }];
    default:
      if (isSilver) return [{ name: '925 Silver', purity: '925', size: null, weight: w(baseWeight) }];
      return goldPurities.map((p) => ({ name: `${p} Gold`, purity: p, size: null, weight: w(baseWeight * (p === '22K' ? 1.04 : 1)) }));
  }
}

function describe(name: string, cat: CategoryDef, brand: string, metal: string, stone: string | undefined) {
  const stoneLine = stone
    ? stone === 'Diamond'
      ? 'Set with IGI-certified, conflict-free diamonds (VS–SI clarity, F–G colour) that are hand-selected for brilliance.'
      : `Accented with hand-set ${stone.toLowerCase()} for a rich pop of colour.`
    : 'Its high-polish finish brings out the warm lustre of the metal.';
  return {
    short: `${metal}${stone ? ` with ${stone.toLowerCase()}` : ''} · ${cat.name.replace(/s$/, '')} by ${brand}`,
    long: [
      `The ${name} from ${brand} is crafted in ${metal.toLowerCase()} by our karigars in Mumbai and Coimbatore.`,
      stoneLine,
      metal === 'Silver'
        ? 'Made in BIS-hallmarked 925 sterling silver with an anti-tarnish coating.'
        : 'Every piece is BIS hallmarked with a unique HUID and comes with a certificate of authenticity.',
      'Arrives in a Swarnika gift box with free insured shipping on orders above ₹5,000 and a 15-day easy return window.',
    ].join(' '),
  };
}

async function reset() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) {
    await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
  }
}

async function main() {
  const started = Date.now();
  // Containers call the seed with --if-empty so restarts never wipe data people have created.
  if (process.argv.includes('--if-empty') && (await prisma.product.count()) > 0) {
    console.log('Database already has data — skipping seed (--if-empty).');
    return;
  }
  console.log('Seeding Swarnika demo data…');
  await reset();

  // ---------- brands & categories ----------
  const brands = await Promise.all(
    BRANDS.map((b) => prisma.brand.create({ data: { ...b, logoUrl: mediaUrl.brand(b.slug) } })),
  );
  const brandBySlug = new Map(brands.map((b) => [b.slug, b]));
  const categories = await Promise.all(
    CATEGORIES.map((c, i) =>
      prisma.category.create({
        data: {
          name: c.name, slug: c.slug, description: c.description, sortOrder: i, isFeatured: c.featured,
          imageUrl: mediaUrl.category(c.shape, c.metal, c.slug),
        },
      }),
    ),
  );

  // Which brands plausibly make each category
  const brandPool = (cat: CategoryDef, stone?: string): string[] => {
    if (cat.slug === 'mens-collection') return ['rudra-men', 'swarnika-signature'];
    if (cat.slug === 'kids-collection') return ['chandni', 'aarohi'];
    if (cat.metal === 'silver') return ['tara-silver'];
    if (cat.slug === 'gold-coins') return ['swarnika-signature'];
    if (stone === 'Diamond') return ['noor-diamonds', 'aarohi', 'swarnika-signature'];
    if (stone && ['Ruby', 'Emerald', 'Sapphire', 'Navratna'].includes(stone)) return ['nakshatra', 'meher'];
    if (stone && ['Polki', 'Kundan', 'Meenakari'].includes(stone)) return ['meher', 'kanchan-heritage'];
    if (/Temple|Lakshmi|Kasu|Antique|Nakshi|Mango/.test(cat.name)) return ['kanchan-heritage'];
    return ['swarnika-signature', 'aarohi', 'vriksha', 'kanchan-heritage'];
  };

  // ---------- products, images, variants, inventory ----------
  type SeededVariant = { id: string; productId: string; price: number; name: string; sku: string; stock: number };
  const variantsByProduct = new Map<string, SeededVariant[]>();
  const productMeta = new Map<string, { name: string; image: string; categorySlug: string }>();
  let skuCounter = 1000;

  for (const [ci, cat] of CATEGORIES.entries()) {
    const category = categories[ci];
    for (const def of cat.products) {
      const metal = def.metal ?? (cat.metal === 'silver' ? 'Silver' : 'Yellow Gold');
      const brandSlug = def.name.includes('Temple') || def.name.includes('Antique') ? 'kanchan-heritage' : pick(brandPool(cat, def.stone));
      const brand = brandBySlug.get(brandSlug)!;
      const shape: Shape = def.shape ?? cat.shape;
      const svgMetal = METAL_SVG[metal] ?? 'yellow-gold';
      const baseWeight = Math.round((cat.weight[0] + rand() * (cat.weight[1] - cat.weight[0])) * 100) / 100;
      const specs = variantSpecs(cat, metal, def.stone, baseWeight, def.name);
      const making = cat.variantKind === 'coin' ? 0.04 : metal === 'Silver' ? 0.12 : 0.12 + rand() * 0.1;
      const stone = stoneValue(def.stone, baseWeight);
      const discount = chance(0.55) ? pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2]) : 0;
      const priced = specs.map((s) => {
        const price = round10((s.weight * RATE_PER_GRAM[s.purity] * (1 + making) + stone) * 1.03);
        return { ...s, price, mrp: discount ? round10(price / (1 - discount)) : price };
      });
      const cheapest = priced.reduce((a, b) => (b.price < a.price ? b : a));
      const isNew = chance(0.16);
      const createdAt = isNew ? daysAgo(int(1, 28)) : daysAgo(int(35, 360));
      const slug = slugify(def.name);
      const skuBase = `SW${cat.slug.slice(0, 3).toUpperCase()}${skuCounter++}`;
      const text = describe(def.name, cat, brand.name, metal, def.stone);
      const purities = [...new Set(priced.map((p) => p.purity))];
      const gender = def.gender ?? cat.gender;

      const product = await prisma.product.create({
        data: {
          name: def.name,
          slug,
          sku: skuBase,
          shortDescription: text.short,
          description: text.long,
          categoryId: category.id,
          brandId: brand.id,
          gender,
          metal,
          price: cheapest.price,
          mrp: cheapest.mrp,
          weightGrams: cheapest.weight,
          specifications: {
            Metal: metal,
            Purity: purities.map((p) => (p === '925' ? '925 Sterling Silver' : p)).join(' / '),
            'Approx. weight': `${cheapest.weight.toFixed(2)} g (varies by option)`,
            ...(def.stone ? { Stone: def.stone } : {}),
            ...(def.stone === 'Diamond' ? { 'Diamond quality': 'VS–SI clarity, F–G colour', Certification: 'IGI certified' } : {}),
            Hallmark: metal === 'Silver' ? 'BIS 925 hallmark' : 'BIS hallmarked with HUID',
            Finish: pick(['High polish', 'Matte & polish', 'Antique', 'Rhodium plated', 'Textured']),
            Occasion: pick(['Everyday', 'Office wear', 'Festive', 'Wedding', 'Gifting']),
            'Made in': 'India',
          } satisfies Prisma.InputJsonObject,
          tags: [cat.slug, metal.toLowerCase(), ...(def.stone ? [def.stone.toLowerCase()] : []), gender.toLowerCase(), ...slug.split('-')],
          isFeatured: chance(0.14),
          isTrending: chance(0.14),
          isBestSeller: false, // set after orders are generated
          isNewArrival: isNew,
          createdAt,
          images: {
            create: [1, 2, 3].map((view) => ({
              url: mediaUrl.product(shape, svgMetal, view, slug),
              alt: `${def.name} — ${['front view', 'close-up', 'styled on velvet'][view - 1]}`,
              sortOrder: view - 1,
            })),
          },
        },
      });

      const seeded: SeededVariant[] = [];
      for (const [vi, v] of priced.entries()) {
        const roll = rand();
        const stock = roll < 0.08 ? 0 : roll < 0.22 ? int(1, 3) : int(4, 30);
        const variant = await prisma.productVariant.create({
          data: {
            productId: product.id,
            sku: `${skuBase}-${vi + 1}`,
            name: v.name,
            purity: v.purity,
            size: v.size,
            price: v.price,
            mrp: v.mrp,
            isDefault: v === cheapest,
            inventory: { create: { quantity: stock, lowStockThreshold: 3 } },
          },
        });
        seeded.push({ id: variant.id, productId: product.id, price: v.price, name: v.name, sku: variant.sku, stock });
      }
      variantsByProduct.set(product.id, seeded);
      productMeta.set(product.id, { name: def.name, image: mediaUrl.product(shape, svgMetal, 1, slug), categorySlug: cat.slug });
    }
  }
  const productIds = [...variantsByProduct.keys()];
  console.log(`  ${brands.length} brands, ${categories.length} categories, ${productIds.length} products`);

  // ---------- customers, carts, wishlists, addresses ----------
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const customers: { id: string; firstName: string; addresses: Prisma.AddressGetPayload<object>[] }[] = [];
  for (const [i, [first, last]] of CUSTOMERS.entries()) {
    const home = CITIES[i % CITIES.length];
    const user = await prisma.user.create({
      data: {
        firstName: first,
        lastName: last,
        email: `${first}.${last}`.toLowerCase() + '@example.com',
        // Fictional numbers in the 90000-xxxxx range
        phone: `90000${String(10001 + i).slice(-5)}`,
        passwordHash,
        dateOfBirth: chance(0.7) ? new Date(Date.UTC(int(1965, 2002), int(0, 11), int(1, 28))) : null,
        createdAt: daysAgo(int(150, 500)),
        cart: { create: {} },
        wishlist: { create: {} },
      },
    });
    const addrData: Prisma.AddressCreateManyInput[] = [
      {
        userId: user.id, fullName: `${first} ${last}`, phone: user.phone,
        line1: `Flat ${int(1, 12)}0${int(1, 4)}, ${pick(BUILDINGS)}`, line2: `${home.street}, ${home.area}`,
        landmark: pick(LANDMARKS), city: home.city, state: home.state, pincode: home.pincode, type: 'HOME', isDefault: true,
      },
    ];
    if (chance(0.5)) {
      const work = pick(CITIES.filter((c) => c.city === home.city || chance(0.15)));
      addrData.push({
        userId: user.id, fullName: `${first} ${last}`, phone: user.phone,
        line1: `${pick(['2nd', '3rd', '4th', '5th', '6th', '8th'])} Floor, ${pick(['Tech Park One', 'Prestige Towers', 'Business Bay', 'Cyber Gateway'])}`,
        line2: `${work.street}, ${work.area}`, landmark: null, city: work.city, state: work.state, pincode: work.pincode,
        type: 'WORK', isDefault: false,
      });
    }
    await prisma.address.createMany({ data: addrData });
    const addresses = await prisma.address.findMany({ where: { userId: user.id }, orderBy: { isDefault: 'desc' } });
    customers.push({ id: user.id, firstName: first, addresses });
  }
  console.log(`  ${customers.length} customers with addresses, carts and wishlists`);

  // ---------- coupons ----------
  const year = NOW.getFullYear();
  const couponRows: Prisma.CouponCreateInput[] = [
    { code: 'WELCOME10', description: '10% off your first order (up to ₹2,000) on orders above ₹5,000', discountType: 'PERCENT', value: 10, minOrderValue: 5_000, maxDiscount: 2_000, startsAt: daysAgo(400), expiresAt: daysAgo(-365) },
    { code: 'FLAT1000', description: 'Flat ₹1,000 off on orders above ₹10,000', discountType: 'FLAT', value: 1_000, minOrderValue: 10_000, startsAt: daysAgo(200), expiresAt: daysAgo(-180) },
    { code: 'FESTIVE15', description: '15% off (up to ₹7,500) on orders above ₹25,000', discountType: 'PERCENT', value: 15, minOrderValue: 25_000, maxDiscount: 7_500, startsAt: daysAgo(60), expiresAt: daysAgo(-60) },
    { code: 'BRIDAL5000', description: 'Flat ₹5,000 off bridal shopping above ₹1,00,000', discountType: 'FLAT', value: 5_000, minOrderValue: 100_000, startsAt: daysAgo(120), expiresAt: daysAgo(-240) },
    { code: 'SILVER20', description: '20% off (up to ₹1,500) on orders above ₹3,000', discountType: 'PERCENT', value: 20, minOrderValue: 3_000, maxDiscount: 1_500, startsAt: daysAgo(90), expiresAt: daysAgo(-90) },
    { code: 'FIRSTBUY500', description: 'Flat ₹500 off on orders above ₹2,500', discountType: 'FLAT', value: 500, minOrderValue: 2_500, startsAt: daysAgo(300), expiresAt: daysAgo(-300), usageLimit: 1_000 },
    { code: 'SHIP99', description: '₹99 off — covers standard shipping on orders above ₹1,000', discountType: 'FLAT', value: 99, minOrderValue: 1_000, startsAt: daysAgo(30), expiresAt: daysAgo(-120) },
    { code: 'GOLDRUSH8', description: '8% off (up to ₹4,000) above ₹40,000 — limited to first 100 orders', discountType: 'PERCENT', value: 8, minOrderValue: 40_000, maxDiscount: 4_000, startsAt: daysAgo(45), expiresAt: daysAgo(-30), usageLimit: 100, usedCount: 100 },
    { code: `DIWALI${year - 1}`, description: 'Diwali offer — 12% off (expired)', discountType: 'PERCENT', value: 12, minOrderValue: 15_000, maxDiscount: 5_000, startsAt: daysAgo(420), expiresAt: daysAgo(380) },
    { code: `NEWYEAR${String(year + 1).slice(-2)}`, description: 'New Year special — ₹2,026 off above ₹20,000 (starts 1 January)', discountType: 'FLAT', value: 2_026, minOrderValue: 20_000, startsAt: new Date(Date.UTC(year + 1, 0, 1)), expiresAt: new Date(Date.UTC(year + 1, 0, 31)) },
  ];
  const coupons = [];
  for (const c of couponRows) coupons.push(await prisma.coupon.create({ data: c }));
  const usableCoupons = coupons.filter((c) => ['WELCOME10', 'FLAT1000', 'FESTIVE15', 'SILVER20', 'FIRSTBUY500', 'SHIP99'].includes(c.code));

  // ---------- orders ----------
  const plan: OrderStatus[] = shuffle([
    ...Array<OrderStatus>(18).fill('DELIVERED'), ...Array<OrderStatus>(6).fill('SHIPPED'),
    ...Array<OrderStatus>(4).fill('OUT_FOR_DELIVERY'), ...Array<OrderStatus>(5).fill('PROCESSING'),
    ...Array<OrderStatus>(6).fill('CONFIRMED'), ...Array<OrderStatus>(4).fill('PENDING'),
    ...Array<OrderStatus>(7).fill('CANCELLED'),
  ]);
  // Give the primary demo customer (Priya) one order in each interesting state.
  const priyaStatuses: OrderStatus[] = ['DELIVERED', 'SHIPPED', 'PROCESSING', 'PENDING', 'CANCELLED', 'DELIVERED'];
  const assignments = plan.map((status, i) => ({ status, customer: customers[1 + (i % (customers.length - 1))] }));
  for (const [i, s] of priyaStatuses.entries()) {
    const idx = assignments.findIndex((a, j) => j >= i * 3 && a.status === s && a.customer !== customers[0]);
    if (idx >= 0) assignments[idx].customer = customers[0];
  }

  const FLOW: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  const delivered: { userId: string; productId: string; orderedAt: Date }[] = [];
  const soldBy = new Map<string, number>();
  let orderCount = 0;
  let paymentCount = 0;

  for (const { status, customer } of assignments) {
    const age =
      status === 'DELIVERED' ? int(8, 150) : status === 'CANCELLED' ? int(3, 120)
        : status === 'PENDING' || status === 'CONFIRMED' ? int(2, 4) : int(2, 7);
    const placedAt = daysAgo(age, int(0, 12));
    const method: PaymentMethod = status === 'PENDING' ? pick(['UPI', 'CARD'] as const) : pick(['COD', 'UPI', 'UPI', 'CARD'] as const);
    const shipping: ShippingMethod = chance(0.25) ? 'EXPRESS' : 'STANDARD';
    const address = pick(customer.addresses);

    // 1–3 distinct products; a variant per product
    const lines = shuffle(productIds).slice(0, pick([1, 1, 1, 2, 2, 3])).map((pid) => {
      const v = pick(variantsByProduct.get(pid)!);
      const meta = productMeta.get(pid)!;
      return { pid, v, meta, quantity: meta.categorySlug === 'gold-coins' || chance(0.1) ? int(1, 2) : 1 };
    });
    const subtotal = lines.reduce((s, l) => s + l.v.price * l.quantity, 0);
    let coupon = null as (typeof coupons)[number] | null;
    let discount = 0;
    if (chance(0.35)) {
      const fits = usableCoupons.map((c) => ({ c, r: evaluateCoupon(c, subtotal, placedAt) })).filter((x) => x.r.ok);
      if (fits.length) {
        const best = fits.reduce((a, b) => ((a.r as { discount: number }).discount >= (b.r as { discount: number }).discount ? a : b));
        coupon = best.c;
        discount = (best.r as { discount: number }).discount;
      }
    }
    const totals = computeTotals(lines.map((l) => ({ unitPrice: l.v.price, quantity: l.quantity })), discount, shipping);

    // Status history
    const history: { status: OrderStatus; note: string; createdAt: Date }[] = [];
    const city = address.city;
    const notes: Partial<Record<OrderStatus, string>> = {
      CONFIRMED: method === 'COD' ? `Order confirmed. Please keep ₹${totals.total.toLocaleString('en-IN')} ready for Cash on Delivery.` : `Payment of ₹${totals.total.toLocaleString('en-IN')} received`,
      PROCESSING: 'Your jewellery is being quality-checked, hallmarked and packed',
      SHIPPED: `Shipped from the Swarnika fulfilment centre, Mumbai — AWB SWX${int(10_000_000, 99_999_999)}`,
      OUT_FOR_DELIVERY: `Out for delivery in ${city}. OTP verification needed at delivery.`,
      DELIVERED: 'Delivered and signed for. Thank you for shopping with Swarnika!',
    };
    let cursor = placedAt.getTime();
    const step = () => (cursor += int(4, 30) * 3_600_000);
    history.push({ status: 'PENDING', note: method === 'COD' ? 'Order placed' : 'Order placed — awaiting payment', createdAt: new Date(cursor) });

    let paymentStatus: PaymentStatus = 'PENDING';
    let cancelledAt: Date | null = null;
    let deliveredAt: Date | null = null;
    const payments: Prisma.PaymentCreateWithoutOrderInput[] = [];
    const ref = (p: string) => `${p}-${Math.floor(rand() * 1e16).toString(16).toUpperCase().padStart(14, '0')}`;
    const instrument =
      method === 'UPI' ? `UPI ${customer.firstName.toLowerCase().slice(0, 2)}•••@ok${pick(['axis', 'hdfcbank', 'icici', 'sbi'])}`
        : method === 'CARD' ? `${pick(['VISA', 'MASTERCARD', 'RUPAY'])} •••• ${int(1000, 9999)}` : 'Cash on Delivery';

    if (status === 'PENDING') {
      // Awaiting payment: half had a failed attempt.
      if (chance(0.5)) {
        paymentStatus = 'FAILED';
        payments.push({ method, status: 'FAILED', amount: totals.total, transactionRef: ref('FAIL'), instrument, failureReason: method === 'UPI' ? 'Payment declined by your UPI app' : 'Card declined by the issuing bank', createdAt: new Date(cursor + 120_000) });
      }
    } else {
      const reachIdx = status === 'CANCELLED' ? int(0, 2) : FLOW.indexOf(status);
      for (let s = 1; s <= reachIdx; s++) {
        const st = FLOW[s];
        history.push({ status: st, note: notes[st]!, createdAt: new Date(step()) });
      }
      const paidOnline = method !== 'COD' && reachIdx >= 1;
      if (paidOnline) {
        paymentStatus = 'PAID';
        payments.push({ method, status: 'PAID', amount: totals.total, transactionRef: ref('TXN'), instrument, paidAt: history[1].createdAt, createdAt: history[1].createdAt });
      }
      if (method === 'COD') {
        const collected = status === 'DELIVERED';
        paymentStatus = collected ? 'PAID' : 'PENDING';
        payments.push({ method: 'COD', status: collected ? 'PAID' : 'PENDING', amount: totals.total, transactionRef: ref('COD'), instrument, paidAt: collected ? new Date(cursor) : null, createdAt: placedAt });
      }
      if (status === 'DELIVERED') deliveredAt = new Date(cursor);
      if (status === 'CANCELLED') {
        cancelledAt = new Date(step());
        const reason = pick(['Ordered by mistake', 'Found a better design', 'Delivery date too late', 'Changed my mind']);
        history.push({ status: 'CANCELLED', note: `Cancelled by you. Reason: ${reason}${paidOnline ? `. Refund of ₹${totals.total.toLocaleString('en-IN')} initiated to the original payment method` : ''}`, createdAt: cancelledAt });
        if (paidOnline) {
          paymentStatus = 'REFUNDED';
          payments[0].status = 'REFUNDED';
        } else {
          paymentStatus = 'FAILED';
          for (const p of payments) { p.status = 'FAILED'; p.failureReason = 'Order cancelled'; }
        }
      }
    }

    await prisma.order.create({
      data: {
        orderNumber: generateOrderNumber(placedAt),
        userId: customer.id,
        addressId: address.id,
        couponId: coupon?.id,
        couponCode: coupon?.code,
        status,
        paymentMethod: method,
        paymentStatus,
        shippingMethod: shipping,
        subtotal: totals.subtotal,
        discount: totals.discount,
        shippingFee: totals.shippingFee,
        taxAmount: totals.taxAmount,
        total: totals.total,
        shippingAddress: {
          fullName: address.fullName, phone: address.phone, line1: address.line1, line2: address.line2,
          landmark: address.landmark, city: address.city, state: address.state, pincode: address.pincode, type: address.type,
        },
        notes: chance(0.15) ? pick(['Please gift wrap', 'Call before delivery', 'Deliver after 6 PM']) : null,
        placedAt,
        estimatedDelivery: addBusinessDays(placedAt, SHIPPING_OPTIONS[shipping].days),
        deliveredAt,
        cancelledAt,
        createdAt: placedAt,
        items: {
          create: lines.map((l) => ({
            productId: l.pid, variantId: l.v.id, productName: l.meta.name, variantName: l.v.name, sku: l.v.sku,
            imageUrl: l.meta.image, unitPrice: l.v.price, quantity: l.quantity, lineTotal: l.v.price * l.quantity, createdAt: placedAt,
          })),
        },
        statusHistory: { create: history },
        payments: { create: payments },
      },
    });
    if (coupon) await prisma.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
    for (const l of lines) {
      if (status !== 'CANCELLED') soldBy.set(l.pid, (soldBy.get(l.pid) ?? 0) + l.quantity);
      if (status === 'DELIVERED') delivered.push({ userId: customer.id, productId: l.pid, orderedAt: placedAt });
    }
    orderCount++;
    paymentCount += payments.length;
  }
  console.log(`  ${orderCount} orders with items, status history and ${paymentCount} payments`);

  // ---------- reviews ----------
  const reviewed = new Set<string>();
  const reviews: Prisma.ReviewCreateManyInput[] = [];
  const addReview = (userId: string, productId: string, verified: boolean, after: Date) => {
    const key = `${userId}:${productId}`;
    if (reviewed.has(key)) return;
    reviewed.add(key);
    const roll = rand();
    const rating = roll < 0.55 ? 5 : roll < 0.85 ? 4 : roll < 0.95 ? 3 : 2;
    reviews.push({
      userId, productId, rating, isVerifiedPurchase: verified,
      title: pick(REVIEW_TITLES[rating]), comment: pick(REVIEW_COMMENTS[rating]),
      createdAt: new Date(Math.min(NOW.getTime() - 3_600_000, after.getTime() + int(3, 20) * 86_400_000)),
    });
  };
  for (const d of delivered) addReview(d.userId, d.productId, true, d.orderedAt);
  // Additional reviews so most of the catalogue carries ratings
  for (const pid of productIds) {
    const n = chance(0.8) ? int(1, 3) : 0;
    for (let k = 0; k < n; k++) addReview(pick(customers).id, pid, false, daysAgo(int(20, 200)));
  }
  await prisma.review.createMany({ data: reviews });
  console.log(`  ${reviews.length} reviews`);

  // ---------- derived product stats ----------
  const agg = await prisma.review.groupBy({ by: ['productId'], _avg: { rating: true }, _count: { _all: true } });
  const aggBy = new Map(agg.map((a) => [a.productId, a]));
  const bySales = [...productIds].map((pid) => ({ pid, sold: (soldBy.get(pid) ?? 0) * 7 + int(0, 40) })).sort((a, b) => b.sold - a.sold);
  const bestSellers = new Set(bySales.slice(0, 16).map((x) => x.pid));
  for (const { pid, sold } of bySales) {
    const a = aggBy.get(pid);
    await prisma.product.update({
      where: { id: pid },
      data: {
        soldCount: sold,
        isBestSeller: bestSellers.has(pid),
        ratingAvg: a?._avg.rating ?? 0,
        ratingCount: a?._count._all ?? 0,
      },
    });
  }

  // ---------- banners ----------
  await prisma.banner.createMany({
    data: [
      { title: 'The Bridal Edit', subtitle: 'Polki chokers, temple haarams and heirloom bangles for your big day', imageUrl: mediaUrl.banner('bridal'), ctaLabel: 'Shop bridal', ctaLink: '/category/necklaces', placement: 'HERO', sortOrder: 0 },
      { title: 'Diamonds, Everyday', subtitle: 'IGI-certified diamond rings and studs from ₹12,000', imageUrl: mediaUrl.banner('diamonds'), ctaLabel: 'Explore diamonds', ctaLink: '/products?q=diamond', placement: 'HERO', sortOrder: 1 },
      { title: 'Festive Gold Bangles', subtitle: 'Up to 20% off making charges — use code FESTIVE15', imageUrl: mediaUrl.banner('festive'), ctaLabel: 'Shop bangles', ctaLink: '/category/bangles', placement: 'HERO', sortOrder: 2 },
      { title: 'Sterling Silver Payals', subtitle: '20% off with SILVER20', imageUrl: mediaUrl.banner('silver'), ctaLabel: 'Shop anklets', ctaLink: '/category/anklets', placement: 'PROMO', sortOrder: 0 },
      { title: 'Gold Coins for Every Occasion', subtitle: '24K BIS hallmarked coins from 1 g', imageUrl: mediaUrl.banner('coins'), ctaLabel: 'Buy gold coins', ctaLink: '/category/gold-coins', placement: 'PROMO', sortOrder: 1 },
      { title: 'For Him', subtitle: 'Kadas, signet rings and chains', imageUrl: mediaUrl.banner('men'), ctaLabel: "Shop men's", ctaLink: '/category/mens-collection', placement: 'PROMO', sortOrder: 2 },
    ],
  });

  // ---------- a lived-in cart & wishlist for the demo customer ----------
  const priya = customers[0];
  const inStock = productIds.filter((pid) => variantsByProduct.get(pid)!.some((v) => v.stock >= 2));
  const priyaCart = await prisma.cart.findUniqueOrThrow({ where: { userId: priya.id } });
  for (const pid of shuffle(inStock).slice(0, 2)) {
    const v = variantsByProduct.get(pid)!.find((x) => x.stock >= 2)!;
    await prisma.cartItem.create({ data: { cartId: priyaCart.id, variantId: v.id, quantity: 1 } });
  }
  const priyaWl = await prisma.wishlist.findUniqueOrThrow({ where: { userId: priya.id } });
  await prisma.wishlistItem.createMany({ data: shuffle(productIds).slice(0, 4).map((productId) => ({ wishlistId: priyaWl.id, productId })) });
  // Other customers' wishlists
  for (const c of customers.slice(1)) {
    const wl = await prisma.wishlist.findUniqueOrThrow({ where: { userId: c.id } });
    await prisma.wishlistItem.createMany({ data: shuffle(productIds).slice(0, int(0, 5)).map((productId) => ({ wishlistId: wl.id, productId })) });
  }

  await prisma.newsletterSubscriber.createMany({ data: customers.slice(0, 12).map((_, i) => ({ email: `subscriber${i + 1}@example.com` })) });

  const counts = await Promise.all([
    prisma.user.count(), prisma.category.count(), prisma.brand.count(), prisma.product.count(),
    prisma.productImage.count(), prisma.productVariant.count(), prisma.inventory.count(), prisma.order.count(),
    prisma.orderItem.count(), prisma.payment.count(), prisma.review.count(), prisma.coupon.count(),
    prisma.banner.count(), prisma.address.count(),
  ]);
  const labels = ['users', 'categories', 'brands', 'products', 'product_images', 'product_variants', 'inventory', 'orders', 'order_items', 'payments', 'reviews', 'coupons', 'banners', 'addresses'];
  console.log('  Row counts: ' + labels.map((l, i) => `${l}=${counts[i]}`).join(', '));
  const statusCounts = await prisma.order.groupBy({ by: ['status'], _count: { _all: true } });
  console.log('  Orders by status: ' + statusCounts.map((s) => `${STATUS_LABELS[s.status]}=${s._count._all}`).join(', '));
  console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s. Demo login: priya.sharma@example.com / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
