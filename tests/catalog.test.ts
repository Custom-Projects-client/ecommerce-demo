import { describe, expect, it } from 'vitest';
import { api, newCustomer, prisma } from './helpers.js';

type Card = { id: string; slug: string; price: number; mrp: number; inStock: boolean; ratingAvg: number; brand: { slug: string }; category: { slug: string }; metal: string };

describe('Products', () => {
  it('lists active products with pagination', async () => {
    const res = await api().get('/api/products?limit=12&page=2');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(12);
    expect(res.body.pagination).toMatchObject({ page: 2, limit: 12, total: 100, totalPages: 9 });
    const first = await api().get('/api/products?limit=12&page=1');
    const ids = new Set(first.body.items.map((p: Card) => p.id));
    expect(res.body.items.some((p: Card) => ids.has(p.id))).toBe(false);
  });

  it('filters by category, brand, metal, price and stock', async () => {
    const res = await api().get('/api/products?category=rings,earrings&limit=48');
    expect(res.body.items.every((p: Card) => ['rings', 'earrings'].includes(p.category.slug))).toBe(true);
    expect(res.body.pagination.total).toBe(14);

    const brand = await api().get('/api/products?brand=tara-silver&limit=48');
    expect(brand.body.items.length).toBeGreaterThan(0);
    expect(brand.body.items.every((p: Card) => p.brand.slug === 'tara-silver' && p.metal === 'Silver')).toBe(true);

    const price = await api().get('/api/products?minPrice=10000&maxPrice=50000&limit=48');
    expect(price.body.items.every((p: Card) => p.price >= 10000 && p.price <= 50000)).toBe(true);

    const metal = await api().get('/api/products?metal=rose%20gold&limit=48');
    expect(metal.body.items.every((p: Card) => p.metal === 'Rose Gold')).toBe(true);

    const stock = await api().get('/api/products?inStock=true&limit=48');
    expect(stock.body.items.every((p: Card) => p.inStock)).toBe(true);

    const sale = await api().get('/api/products?onSale=true&limit=48');
    expect(sale.body.items.length).toBeGreaterThan(0);
    expect(sale.body.items.every((p: Card) => p.mrp > p.price)).toBe(true);
  });

  it('sorts by price both ways and by rating', async () => {
    const asc = (await api().get('/api/products?sort=price_asc&limit=48')).body.items.map((p: Card) => p.price);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = (await api().get('/api/products?sort=price_desc&limit=48')).body.items.map((p: Card) => p.price);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const rating = (await api().get('/api/products?sort=rating&limit=48')).body.items.map((p: Card) => p.ratingAvg);
    expect(rating).toEqual([...rating].sort((a, b) => b - a));
  });

  it('returns facets for the current scope', async () => {
    const res = await api().get('/api/products?category=anklets');
    expect(res.body.facets.metals).toEqual([{ value: 'Silver', count: 7 }]);
    expect(res.body.facets.price.min).toBeLessThanOrEqual(res.body.facets.price.max);
  });

  it('searches by name, tag, brand and category', async () => {
    const byName = await api().get('/api/products?q=jhumka');
    expect(byName.body.items.map((p: Card) => p.slug)).toContain('temple-jhumka-earrings');
    const byBrand = await api().get('/api/products?q=noor');
    expect(byBrand.body.items.length).toBeGreaterThan(0);
    const suggestions = await api().get('/api/products/search?q=mangalsutra');
    expect(suggestions.body.products.length).toBeGreaterThan(0);
    expect(suggestions.body.categories.map((c: { slug: string }) => c.slug)).toContain('mangalsutras');
    expect((await api().get('/api/products/search?q=')).status).toBe(422);
  });

  it('returns rails for featured, trending, best sellers and new arrivals', async () => {
    for (const type of ['featured', 'trending', 'bestsellers', 'new']) {
      const res = await api().get(`/api/products/featured?type=${type}&limit=4`);
      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThan(0);
    }
  });

  it('returns product details by slug or id, with variants, stock, specs and related products', async () => {
    const res = await api().get('/api/products/lotus-bloom-diamond-ring');
    expect(res.status).toBe(200);
    const p = res.body;
    expect(p.images.length).toBe(3);
    expect(p.variants.length).toBe(6);
    expect(p.variants[0]).toHaveProperty('stockStatus');
    expect(p.specifications.Metal).toBe('Yellow Gold');
    expect(p.related.every((r: Card) => r.category.slug === 'rings' && r.id !== p.id)).toBe(true);
    expect(p.ratingBreakdown).toHaveLength(5);
    expect(p.price).toBe(Math.min(...p.variants.map((v: { price: number }) => v.price)));

    const byId = await api().get(`/api/products/${p.id}`);
    expect(byId.body.slug).toBe('lotus-bloom-diamond-ring');
    expect((await api().get('/api/products/does-not-exist')).status).toBe(404);
  });

  it('lists reviews and lets a logged-in customer add one, updating the rating', async () => {
    const slug = 'minimal-chain-anklet';
    const before = (await api().get(`/api/products/${slug}`)).body;
    const list = await api().get(`/api/products/${slug}/reviews`);
    expect(list.status).toBe(200);

    expect((await api().post(`/api/products/${slug}/reviews`).send({ rating: 5, title: 'Nice', comment: 'Really nice anklet' })).status).toBe(401);

    const { agent } = await newCustomer();
    const bad = await agent.post(`/api/products/${slug}/reviews`).send({ rating: 9, title: 'x', comment: 'short' });
    expect(bad.status).toBe(422);
    const created = await agent.post(`/api/products/${slug}/reviews`).send({ rating: 1, title: 'Not for me', comment: 'The clasp feels flimsy to me.' });
    expect(created.status).toBe(201);
    expect(created.body.review.isVerifiedPurchase).toBe(false);
    const dup = await agent.post(`/api/products/${slug}/reviews`).send({ rating: 4, title: 'Again', comment: 'Trying to review twice.' });
    expect(dup.status).toBe(409);

    const after = (await api().get(`/api/products/${slug}`)).body;
    expect(after.ratingCount).toBe(before.ratingCount + 1);
    const db = await prisma.review.aggregate({ where: { productId: after.id }, _avg: { rating: true } });
    expect(after.ratingAvg).toBeCloseTo(Math.round((db._avg.rating ?? 0) * 10) / 10, 5);
  });
});

describe('Categories, brands and content', () => {
  it('lists 15 categories with product counts that add up to the catalogue', async () => {
    const res = await api().get('/api/categories');
    expect(res.body.items).toHaveLength(15);
    const sum = res.body.items.reduce((s: number, c: { productCount: number }) => s + c.productCount, 0);
    expect(sum).toBe(100);
  });

  it('returns products for a category by slug, and 404 for unknown categories', async () => {
    const res = await api().get('/api/categories/bangles/products?sort=price_asc');
    expect(res.status).toBe(200);
    expect(res.body.category.slug).toBe('bangles');
    expect(res.body.items.every((p: Card) => p.category.slug === 'bangles')).toBe(true);
    expect((await api().get('/api/categories/unknown/products')).status).toBe(404);
  });

  it('lists 10 brands, banners and the homepage feed', async () => {
    expect((await api().get('/api/brands')).body.items).toHaveLength(10);
    const banners = await api().get('/api/banners?placement=HERO');
    expect(banners.body.items.every((b: { placement: string }) => b.placement === 'HERO')).toBe(true);
    const home = await api().get('/api/home');
    expect(home.body.heroBanners.length).toBeGreaterThan(0);
    expect(home.body.bestSellers.length).toBeGreaterThan(0);
    expect(home.body.reviews.length).toBeGreaterThan(0);
  });

  it('accepts newsletter signups and contact messages', async () => {
    const first = await api().post('/api/newsletter').send({ email: 'fan@example.com' });
    expect(first.status).toBe(201);
    expect((await api().post('/api/newsletter').send({ email: 'FAN@example.com' })).status).toBe(200);
    expect((await api().post('/api/newsletter').send({ email: 'nope' })).status).toBe(422);

    const contact = await api()
      .post('/api/contact')
      .send({ name: 'Ravi', email: 'ravi@example.com', subject: 'Resizing', message: 'Can you resize a ring I bought?' });
    expect(contact.status).toBe(201);
    expect(await prisma.contactMessage.count({ where: { email: 'ravi@example.com' } })).toBe(1);
  });

  it('lists currently valid coupons only', async () => {
    const codes = (await api().get('/api/coupons')).body.items.map((c: { code: string }) => c.code);
    expect(codes).toContain('WELCOME10');
    expect(codes).not.toContain('GOLDRUSH8'); // usage limit reached
    expect(codes.some((c: string) => c.startsWith('DIWALI'))).toBe(false); // expired
    expect(codes.some((c: string) => c.startsWith('NEWYEAR'))).toBe(false); // not started
  });

  it('serves generated SVG media', async () => {
    const res = await api().get('/media/product/ring/rose-gold/2/sample.svg');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/image\/svg\+xml/);
    expect((await api().get('/media/product/spaceship/rose-gold/2/x.svg')).status).toBe(404);
  });
});
