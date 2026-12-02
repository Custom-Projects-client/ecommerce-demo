import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, ChevronDown, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { catalogApi, type ProductQuery } from '@/api';
import type { Category, ProductList } from '@/api/types';
import { ProductGrid } from '@/components/ProductCard';
import { Breadcrumbs, EmptyState, ErrorState, Pagination } from '@/components/ui';
import { formatINR } from '@/lib/format';
import { useAsync, useDocumentTitle } from '@/lib/hooks';

const SORTS = [
  { value: 'relevance', label: 'Recommended' },
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
];

const PRICE_BANDS: { label: string; min?: number; max?: number }[] = [
  { label: 'Under ₹10,000', max: 10_000 },
  { label: '₹10,000 – ₹25,000', min: 10_000, max: 25_000 },
  { label: '₹25,000 – ₹50,000', min: 25_000, max: 50_000 },
  { label: '₹50,000 – ₹1,00,000', min: 50_000, max: 100_000 },
  { label: 'Above ₹1,00,000', min: 100_000 },
];

const GENDERS = [
  { value: 'WOMEN', label: 'Women' },
  { value: 'MEN', label: 'Men' },
  { value: 'KIDS', label: 'Kids' },
];

const PAGE_SIZE = 12;

function useListQuery(categorySlug?: string) {
  const [params, setParams] = useSearchParams();
  const query: ProductQuery = {
    q: params.get('q') ?? undefined,
    category: categorySlug ? undefined : params.get('category') ?? undefined,
    brand: params.get('brand') ?? undefined,
    metal: params.get('metal') ?? undefined,
    gender: params.get('gender') ?? undefined,
    minPrice: params.get('minPrice') ? Number(params.get('minPrice')) : undefined,
    maxPrice: params.get('maxPrice') ? Number(params.get('maxPrice')) : undefined,
    minRating: params.get('minRating') ? Number(params.get('minRating')) : undefined,
    inStock: params.get('inStock') === 'true' || undefined,
    onSale: params.get('onSale') === 'true' || undefined,
    sort: params.get('sort') ?? 'relevance',
    page: Number(params.get('page') ?? 1),
    limit: PAGE_SIZE,
  };
  const update = (patch: Record<string, string | number | boolean | undefined | null>, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === null || v === '' || v === false) next.delete(k);
      else next.set(k, String(v));
    }
    if (resetPage) next.delete('page');
    setParams(next, { replace: false });
  };
  const toggleList = (key: string, value: string) => {
    const current = (params.get(key) ?? '').split(',').filter(Boolean);
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    update({ [key]: next.join(',') });
  };
  const listValues = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean);
  return { query, update, toggleList, listValues, params, setParams };
}

function FilterGroup({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-ivory-200 py-4 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink">
        {title}
        <ChevronDown className="h-4 w-4 text-ink-muted transition group-open:rotate-180" />
      </summary>
      <fieldset className="mt-3.5 space-y-2.5">
        <legend className="sr-only">{title}</legend>
        {children}
      </fieldset>
    </details>
  );
}

function Check({ checked, onChange, label, count }: { checked: boolean; onChange: () => void; label: string; count?: number }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft hover:text-ink">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 rounded border-ivory-200 accent-ink" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-ink-muted">{count}</span>}
    </label>
  );
}

function Filters({
  data, categories, categorySlug, ctl,
}: { data: ProductList | null; categories: Category[]; categorySlug?: string; ctl: ReturnType<typeof useListQuery> }) {
  const { query, update, toggleList, listValues } = ctl;
  const [min, setMin] = useState(query.minPrice?.toString() ?? '');
  const [max, setMax] = useState(query.maxPrice?.toString() ?? '');
  useEffect(() => {
    setMin(query.minPrice?.toString() ?? '');
    setMax(query.maxPrice?.toString() ?? '');
  }, [query.minPrice, query.maxPrice]);

  return (
    <div>
      {!categorySlug && (
        <FilterGroup title="Category" open={false}>
          {categories.map((c) => (
            <Check key={c.slug} label={c.name} checked={listValues('category').includes(c.slug)} onChange={() => toggleList('category', c.slug)} />
          ))}
        </FilterGroup>
      )}
      <FilterGroup title="Price">
        {PRICE_BANDS.map((b) => {
          const active = query.minPrice === b.min && query.maxPrice === b.max;
          return (
            <label key={b.label} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft hover:text-ink">
              <input
                type="radio"
                name="price"
                checked={active}
                onChange={() => update({ minPrice: b.min, maxPrice: b.max })}
                className="h-4 w-4 accent-ink"
              />
              {b.label}
            </label>
          );
        })}
        <form
          className="flex items-center gap-2 pt-1"
          onSubmit={(e) => {
            e.preventDefault();
            update({ minPrice: min ? Number(min) : undefined, maxPrice: max ? Number(max) : undefined });
          }}
        >
          <input className="input h-9 px-3 text-sm" inputMode="numeric" placeholder="Min ₹" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} aria-label="Minimum price" />
          <span className="text-ink-muted">–</span>
          <input className="input h-9 px-3 text-sm" inputMode="numeric" placeholder="Max ₹" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} aria-label="Maximum price" />
          <button className="btn-outline h-9 px-3">Go</button>
        </form>
        {data && data.facets.price.max > 0 && (
          <p className="text-xs text-ink-muted">Range here: {formatINR(data.facets.price.min)} – {formatINR(data.facets.price.max)}</p>
        )}
      </FilterGroup>
      {data && data.facets.brands.length > 0 && (
        <FilterGroup title="Brand">
          {data.facets.brands.map((b) => (
            <Check key={b.slug} label={b.name} count={b.count} checked={listValues('brand').includes(b.slug)} onChange={() => toggleList('brand', b.slug)} />
          ))}
        </FilterGroup>
      )}
      {data && data.facets.metals.length > 1 && (
        <FilterGroup title="Metal">
          {data.facets.metals.map((m) => (
            <Check key={m.value} label={m.value} count={m.count} checked={listValues('metal').includes(m.value)} onChange={() => toggleList('metal', m.value)} />
          ))}
        </FilterGroup>
      )}
      <FilterGroup title="For" open={false}>
        {GENDERS.map((g) => (
          <label key={g.value} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft hover:text-ink">
            <input type="radio" name="gender" checked={query.gender === g.value} onChange={() => update({ gender: g.value })} className="h-4 w-4 accent-ink" />
            {g.label}
          </label>
        ))}
      </FilterGroup>
      <FilterGroup title="Customer rating" open={false}>
        {[4, 3].map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft hover:text-ink">
            <input type="radio" name="rating" checked={query.minRating === r} onChange={() => update({ minRating: r })} className="h-4 w-4 accent-ink" />
            {r}★ &amp; above
          </label>
        ))}
      </FilterGroup>
      <FilterGroup title="Availability">
        <Check label="In stock only" checked={Boolean(query.inStock)} onChange={() => update({ inStock: !query.inStock })} />
        <Check label="On offer" checked={Boolean(query.onSale)} onChange={() => update({ onSale: !query.onSale })} />
      </FilterGroup>
    </div>
  );
}

export default function ProductListPage() {
  const { slug: categorySlug } = useParams();
  const ctl = useListQuery(categorySlug);
  const { query, update, params, setParams } = ctl;
  const [drawer, setDrawer] = useState(false);
  const { data: categories } = useAsync(() => catalogApi.categories(), []);
  const key = categorySlug + '|' + params.toString();
  const { data, error, loading, reload } = useAsync<ProductList>(
    () => (categorySlug ? catalogApi.categoryProducts(categorySlug, query) : catalogApi.products(query)),
    [key],
  );

  const category = categorySlug ? (data?.category ?? categories?.find((c) => c.slug === categorySlug)) : undefined;
  const title = query.q ? `Results for “${query.q}”` : category ? category.name : query.onSale ? 'Offers' : 'All jewellery';
  useDocumentTitle(query.q ? `Search: ${query.q}` : category?.name ?? 'Shop jewellery');

  const chips = useMemo(() => {
    const out: { label: string; clear: () => void }[] = [];
    const brands = new Map(data?.facets.brands.map((b) => [b.slug, b.name]));
    const cats = new Map(categories?.map((c) => [c.slug, c.name]));
    for (const k of ['category', 'brand', 'metal'] as const) {
      for (const v of ctl.listValues(k)) {
        if (k === 'category' && categorySlug) continue;
        out.push({ label: k === 'brand' ? brands.get(v) ?? v : k === 'category' ? cats.get(v) ?? v : v, clear: () => ctl.toggleList(k, v) });
      }
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      out.push({
        label: `${query.minPrice ? formatINR(query.minPrice) : '₹0'} – ${query.maxPrice ? formatINR(query.maxPrice) : 'any'}`,
        clear: () => update({ minPrice: undefined, maxPrice: undefined }),
      });
    }
    if (query.gender) out.push({ label: GENDERS.find((g) => g.value === query.gender)?.label ?? query.gender, clear: () => update({ gender: undefined }) });
    if (query.minRating) out.push({ label: `${query.minRating}★ & above`, clear: () => update({ minRating: undefined }) });
    if (query.inStock) out.push({ label: 'In stock', clear: () => update({ inStock: undefined }) });
    if (query.onSale) out.push({ label: 'On offer', clear: () => update({ onSale: undefined }) });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.toString(), data, categories, categorySlug]);

  const clearAll = () => setParams(query.q ? new URLSearchParams({ q: query.q }) : new URLSearchParams());

  return (
    <div className="container-page pb-28 pt-6 lg:pb-10 lg:pt-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, ...(category ? [{ label: 'Categories', to: '/categories' }] : []), { label: title }]} />
      <div className="mb-8 max-w-3xl">
        <h1 className="text-display-sm sm:text-display-md">{title}</h1>
        {category?.description && <p className="mt-3 text-[16px] leading-7 text-ink-soft">{category.description}</p>}
      </div>
      <div className="mb-6 flex items-center justify-between gap-4 border-y border-ivory-200 py-3">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {data ? <><span className="font-semibold text-ink">{data.pagination.total}</span> {data.pagination.total === 1 ? 'design' : 'designs'}</> : ' '}
        </p>
        <div className="hidden items-center gap-2 lg:flex">
          <label className="text-sm text-ink-muted" htmlFor="sort">Sort by</label>
          <div className="relative">
            <select id="sort" className="h-9 appearance-none rounded-lg border border-ivory-300 bg-white pl-3 pr-9 text-sm font-medium focus:border-ink focus:outline-none" value={query.sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          </div>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button key={c.label} onClick={c.clear} className="inline-flex items-center gap-1.5 rounded-full border border-ivory-300 bg-white py-1.5 pl-3 pr-2 text-[13px] font-medium transition hover:border-ink">
              {c.label} <X className="h-3.5 w-3.5" />
            </button>
          ))}
          <button onClick={clearAll} className="link text-sm">Clear all</button>
        </div>
      )}

      <div className="flex gap-10">
        <aside className="hidden w-60 shrink-0 lg:block" aria-label="Filters">
          <div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2 scrollbar-none"><Filters data={data} categories={categories ?? []} categorySlug={categorySlug} ctl={ctl} /></div>
        </aside>

        <div className="min-w-0 flex-1">
          {error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !loading && data && data.items.length === 0 ? (
            <EmptyState
              icon={<SearchX className="h-9 w-9" />}
              title="Nothing matches yet"
              body={query.q ? `We couldn't find pieces for “${query.q}”. Try a different word or remove some filters.` : 'Try removing a filter or two to see more designs.'}
              action={
                <div className="flex gap-2">
                  {chips.length > 0 && <button className="btn-outline" onClick={clearAll}>Clear filters</button>}
                  <Link to="/products" className="btn-primary">Browse all jewellery</Link>
                </div>
              }
            />
          ) : (
            <>
              <div className={loading && data ? 'pointer-events-none opacity-60 transition' : ''}>
                <ProductGrid products={data?.items} loading={loading && !data} count={PAGE_SIZE} />
              </div>
              {data && (
                <Pagination
                  page={data.pagination.page}
                  totalPages={data.pagination.totalPages}
                  onChange={(p) => {
                    update({ page: p }, false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[72px] z-30 flex justify-center px-4 lg:hidden">
        <div className="flex overflow-hidden rounded-full bg-ink text-white shadow-pop">
          <button className="flex h-11 items-center gap-2 px-5 text-sm font-semibold" onClick={() => setDrawer(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Filter{chips.length ? ` · ${chips.length}` : ''}
          </button>
          <span className="my-3 w-px bg-white/20" />
          <label className="relative flex h-11 items-center gap-2 px-5 text-sm font-semibold">
            <ArrowUpDown className="h-4 w-4" /> Sort
            <select aria-label="Sort by" className="absolute inset-0 opacity-0" value={query.sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-ink/30" onClick={() => setDrawer(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] animate-slide-up flex-col rounded-t-2xl bg-white" role="dialog" aria-label="Filters">
            <div className="flex items-center justify-between border-b border-ivory-200 px-4 py-3">
              <h2 className="text-lg">Filters</h2>
              <button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close filters"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-4">
              <Filters data={data} categories={categories ?? []} categorySlug={categorySlug} ctl={ctl} />
            </div>
            <div className="flex gap-2 border-t border-ivory-200 p-4 pb-safe">
              <button className="btn-outline flex-1" onClick={clearAll}>Clear</button>
              <button className="btn-primary flex-1" onClick={() => setDrawer(false)}>
                Show {data?.pagination.total ?? ''} results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
