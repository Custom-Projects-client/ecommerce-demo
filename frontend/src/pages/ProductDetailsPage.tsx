import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, ChevronDown, MapPin, PackageX, RotateCcw, ShieldCheck, Star, Truck } from 'lucide-react';
import { catalogApi } from '@/api';
import { errorMessage, fieldErrors } from '@/api/client';
import type { ProductDetails, Review, Variant } from '@/api/types';
import { ProductRail, WishlistButton } from '@/components/ProductCard';
import { Alert, Breadcrumbs, EmptyState, ErrorState, Field, PageLoader, QuantityStepper, Spinner, Stars } from '@/components/ui';
import { formatDate, formatINR } from '@/lib/format';
import { useAddToCart, useAsync, useDocumentTitle, useRequireLogin, useWishlistToggle } from '@/lib/hooks';
import { addBusinessDays, FREE_SHIPPING_OVER } from '@/lib/shipping';
import { useAppSelector } from '@/store';

function Gallery({ product }: { product: ProductDetails }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => setActive(0), [product.id]);

  const onScroll = () => {
    const el = track.current;
    if (el) setActive(Math.round(el.scrollLeft / el.clientWidth));
  };
  const img = product.images[active];

  return (
    <div className="lg:sticky lg:top-28 lg:self-start">
      {/* Mobile: swipeable, full-bleed */}
      <div className="relative -mx-4 sm:-mx-6 lg:hidden">
        <div ref={track} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto scrollbar-none" aria-label="Product images">
          {product.images.map((im) => (
            <img key={im.id} src={im.url} alt={im.alt} className="aspect-[4/5] w-full shrink-0 snap-center bg-ivory-100 object-cover object-center" />
          ))}
        </div>
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 rounded-full bg-white/80 px-1.5 backdrop-blur">
          {product.images.map((im, i) => (
            <button
              key={im.id}
              className="flex h-10 min-w-10 items-center justify-center"
              onClick={() => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })}
              aria-label={`Image ${i + 1}`}
              aria-current={i === active}
            >
              <span className={`block h-1.5 rounded-full transition-all ${i === active ? 'w-5 bg-ink' : 'w-1.5 bg-ink/30'}`} />
            </button>
          ))}
        </div>
      </div>

      {/* Desktop: thumbnails + zoomable main image */}
      <div className="hidden gap-4 lg:flex">
        <div className="flex w-[72px] shrink-0 flex-col gap-3" role="tablist" aria-label="Product images">
          {product.images.map((im, i) => (
            <button
              key={im.id}
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`aspect-[4/5] overflow-hidden rounded-lg bg-ivory-100 ring-offset-2 transition ${i === active ? 'ring-1 ring-ink' : 'opacity-60 hover:opacity-100'}`}
            >
              <img src={im.url} alt={im.alt} className="h-full w-full object-cover object-center" />
            </button>
          ))}
        </div>
        <div
          className="relative aspect-[4/5] flex-1 cursor-zoom-in overflow-hidden rounded-2xl bg-ivory-100"
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseLeave={() => setZoom(null)}
        >
          {img && (
            <img
              key={img.id}
              src={img.url}
              alt={img.alt}
              className="h-full w-full animate-fade-in object-cover object-center transition-transform duration-300 ease-out"
              style={zoom ? { transform: 'scale(1.9)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function VariantPicker({ variants, selected, onSelect }: { variants: Variant[]; selected: Variant; onSelect: (v: Variant) => void }) {
  const purities = [...new Set(variants.map((v) => v.purity).filter(Boolean))] as string[];
  const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))] as string[];
  const choose = (purity: string | null, size: string | null) => {
    const exact = variants.find((v) => v.purity === purity && v.size === size);
    onSelect(exact ?? variants.find((v) => (purity ? v.purity === purity : v.size === size)) ?? selected);
  };
  const opt = (active: boolean, unavailable: boolean) =>
    `relative h-11 min-w-[56px] rounded-lg border px-4 text-sm font-medium transition ${
      active ? 'border-ink bg-ink text-white' : 'border-ivory-300 bg-white text-ink hover:border-ink'
    } ${unavailable && !active ? 'text-ink-muted/60 [background:linear-gradient(to_top_right,transparent_calc(50%-0.5px),#D6D1C9,transparent_calc(50%+0.5px))]' : ''}`;
  const sizeLabel = variants[0]?.size?.includes('g') ? 'Weight' : variants[0]?.size?.includes('"') ? 'Length' : 'Size';
  return (
    <div className="space-y-6">
      {purities.length > 1 && (
        <fieldset>
          <legend className="mb-2.5 text-sm"><span className="font-semibold">Purity</span> <span className="text-ink-muted">· {selected.purity === '925' ? '925 Silver' : selected.purity}</span></legend>
          <div className="flex flex-wrap gap-2">
            {purities.map((p) => (
              <button key={p} className={opt(selected.purity === p, !variants.some((v) => v.purity === p && v.stock > 0))} onClick={() => choose(p, selected.size)} aria-pressed={selected.purity === p}>
                {p === '925' ? '925 Silver' : p}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {sizes.length > 1 && (
        <fieldset>
          <legend className="mb-2.5 text-sm"><span className="font-semibold">{sizeLabel}</span> <span className="text-ink-muted">· {selected.size}</span></legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const v = variants.find((x) => x.size === s && x.purity === selected.purity);
              return (
                <button key={s} className={opt(selected.size === s, !v || v.stock <= 0)} onClick={() => choose(selected.purity, s)} aria-pressed={selected.size === s} aria-label={`${sizeLabel} ${s}${!v || v.stock <= 0 ? ', out of stock' : ''}`}>
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}

function StockLine({ v }: { v: Variant }) {
  const [dot, text, tone] =
    v.stockStatus === 'OUT_OF_STOCK'
      ? ['bg-danger', 'Out of stock in this option', 'text-danger']
      : v.stockStatus === 'LOW_STOCK'
        ? ['bg-amber-500', `Only ${v.stock} left`, 'text-amber-800']
        : ['bg-success', 'In stock — ships within 24 hours', 'text-ink-soft'];
  return (
    <p className={`flex items-center gap-2 text-sm ${tone}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden /> {text}
    </p>
  );
}

function DeliveryCheck({ price }: { price: number }) {
  const [pin, setPin] = useState('');
  const [checked, setChecked] = useState<string | null>(null);
  const valid = /^[1-9]\d{5}$/.test(pin);
  const now = new Date();
  return (
    <div className="rounded-xl border border-ivory-200 bg-white">
      <form
        className="flex items-center gap-2 border-b border-ivory-200 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) setChecked(pin);
        }}
      >
        <MapPin className="ml-1 h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
        <label htmlFor="pin" className="sr-only">PIN code</label>
        <input id="pin" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="Enter PIN code for delivery dates" className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-muted" />
        <button className="btn-ghost h-10 px-4 text-ink" disabled={!valid}>Check</button>
      </form>
      <ul className="space-y-3 p-4 text-sm">
        <li className="flex gap-3">
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} />
          <span>
            {checked ? (
              <>Delivery to <span className="font-semibold">{checked}</span> by <span className="font-semibold">{formatDate(addBusinessDays(now, 5), { weekday: 'short', day: 'numeric', month: 'short' })}</span>, or <span className="font-semibold">{formatDate(addBusinessDays(now, 2), { weekday: 'short', day: 'numeric', month: 'short' })}</span> with Express</>
            ) : (
              'Insured delivery in 2–5 business days'
            )}
            <span className="block text-ink-muted">{price >= FREE_SHIPPING_OVER ? 'Free standard shipping on this piece' : `Free standard shipping above ${formatINR(FREE_SHIPPING_OVER)}`}</span>
          </span>
        </li>
        <li className="flex gap-3"><RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} /><span>15-day easy returns · Lifetime exchange</span></li>
        <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} /><span>Certificate of authenticity included</span></li>
      </ul>
    </div>
  );
}

function Accordion({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-ivory-200">
      <button className="flex w-full items-center justify-between py-4 text-left text-[15px] font-semibold" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {title}
        <ChevronDown className={`h-4 w-4 text-ink-muted transition duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-all duration-300 ease-out ${open ? 'grid-rows-[1fr] pb-5 opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}

function ReviewForm({ slug, onCreated, onCancel }: { slug: string; onCreated: (r: Review) => void; onCancel: () => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ message?: string; fields: Record<string, string> }>({ fields: {} });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr({ fields: {} });
    try {
      onCreated(await catalogApi.addReview(slug, { rating, title, comment }));
    } catch (error) {
      setErr({ message: errorMessage(error), fields: fieldErrors(error) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="card animate-fade-up space-y-5 p-6">
      <h3 className="text-lg">Write a review</h3>
      {err.message && !Object.keys(err.fields).length && <Alert>{err.message}</Alert>}
      <div>
        <p className="label">Your rating</p>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className="rounded p-0.5">
              <Star className={`h-7 w-7 transition ${n <= (hover || rating) ? 'fill-gold-500 text-gold-500' : 'text-ivory-300'}`} strokeWidth={1.5} />
            </button>
          ))}
        </div>
        {err.fields.rating && <p className="mt-1 text-xs text-danger">{err.fields.rating}</p>}
      </div>
      <Field label="Title" error={err.fields.title} htmlFor="rv-title">
        <input id="rv-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Sum it up in a few words" />
      </Field>
      <Field label="Review" error={err.fields.comment} htmlFor="rv-body">
        <textarea id="rv-body" className="input min-h-28" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="How does it look and feel?" />
      </Field>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Publish review'}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Reviews({ product }: { product: ProductDetails }) {
  const user = useAppSelector((s) => s.auth.user);
  const requireLogin = useRequireLogin();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Review[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [writing, setWriting] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [summary, setSummary] = useState({ avg: product.ratingAvg, count: product.ratingCount, breakdown: product.ratingBreakdown });

  useEffect(() => {
    setLoading(true);
    catalogApi
      .reviews(product.slug, page)
      .then((r) => {
        setItems((prev) => (page === 1 ? r.items : [...prev, ...r.items]));
        setTotalPages(r.pagination.totalPages);
      })
      .finally(() => setLoading(false));
  }, [product.slug, page]);

  const onCreated = (r: Review) => {
    setItems((prev) => [r, ...prev]);
    setWriting(false);
    setThanks(true);
    setSummary((s) => {
      const count = s.count + 1;
      return { avg: (s.avg * s.count + r.rating) / count, count, breakdown: s.breakdown.map((b) => (b.rating === r.rating ? { ...b, count: b.count + 1 } : b)) };
    });
  };

  return (
    <section className="mt-24 border-t border-ivory-200 pt-16" id="reviews">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[320px_1fr] lg:gap-20 [&>*]:min-w-0">
        <div>
          <p className="eyebrow">Reviews</p>
          <h2 className="mt-2 text-display-sm">Customer reviews</h2>
          <div className="mt-6 flex items-end gap-3">
            <span className="font-display text-5xl font-semibold tracking-tight">{summary.count ? summary.avg.toFixed(1) : '–'}</span>
            <div className="pb-1.5">
              <Stars value={summary.avg} size={16} />
              <p className="mt-0.5 text-xs text-ink-muted">Based on {summary.count} {summary.count === 1 ? 'review' : 'reviews'}</p>
            </div>
          </div>
          <div className="mt-6 space-y-2">
            {summary.breakdown.map((b) => (
              <div key={b.rating} className="flex items-center gap-3 text-xs">
                <span className="w-3 tabular-nums text-ink-soft">{b.rating}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ivory-200">
                  <div className="h-full rounded-full bg-ink transition-all duration-500" style={{ width: `${summary.count ? (b.count / summary.count) * 100 : 0}%` }} />
                </div>
                <span className="w-5 text-right tabular-nums text-ink-muted">{b.count}</span>
              </div>
            ))}
          </div>
          {!writing && !thanks && (
            <button className="btn-outline mt-8 w-full" onClick={() => requireLogin('Log in to write a review') && setWriting(true)}>
              {user ? 'Write a review' : 'Log in to write a review'}
            </button>
          )}
          {thanks && <div className="mt-8"><Alert kind="success">Thank you — your review is live.</Alert></div>}
        </div>
        <div>
          {writing && <div className="mb-8"><ReviewForm slug={product.slug} onCreated={onCreated} onCancel={() => setWriting(false)} /></div>}
          {!loading && items.length === 0 && !writing && (
            <div className="rounded-2xl border border-dashed border-ivory-300 p-10 text-center">
              <p className="font-medium">No reviews yet</p>
              <p className="mt-1 text-sm text-ink-muted">Own this piece? Be the first to share your thoughts.</p>
            </div>
          )}
          <ul className="divide-y divide-ivory-200">
            {items.map((r) => (
              <li key={r.id} className="py-6 first:pt-0">
                <div className="flex items-center justify-between gap-4">
                  <Stars value={r.rating} size={14} />
                  <span className="text-xs text-ink-muted">{formatDate(r.createdAt)}</span>
                </div>
                <p className="mt-3 font-semibold">{r.title}</p>
                <p className="mt-1.5 leading-7 text-ink-soft">{r.comment}</p>
                <p className="mt-3 flex items-center gap-3 text-xs text-ink-muted">
                  <span className="font-medium text-ink">{r.author}</span>
                  {r.isVerifiedPurchase && <span className="inline-flex items-center gap-1 text-success"><BadgeCheck className="h-3.5 w-3.5" /> Verified purchase</span>}
                </p>
              </li>
            ))}
          </ul>
          {loading && <Spinner className="h-5 w-5 text-ink-muted" />}
          {!loading && page < totalPages && (
            <button className="btn-outline mt-2" onClick={() => setPage((p) => p + 1)}>Show more reviews</button>
          )}
        </div>
      </div>
    </section>
  );
}

export default function ProductDetailsPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { data: product, error, status, loading, reload } = useAsync(() => catalogApi.product(slug), [slug]);
  const [variant, setVariant] = useState<Variant | null>(null);
  const [qty, setQty] = useState(1);
  const { add, adding } = useAddToCart();
  const { ids, pending, toggle } = useWishlistToggle();
  useDocumentTitle(product?.name ?? 'Product');

  useEffect(() => {
    if (!product) return;
    setVariant(product.variants.find((v) => v.isDefault && v.stock > 0) ?? product.variants.find((v) => v.stock > 0) ?? product.variants[0]);
    setQty(1);
  }, [product]);

  const specs = useMemo(() => Object.entries(product?.specifications ?? {}), [product]);

  if (loading) return <PageLoader label="Loading product" />;
  if (status === 404) {
    return (
      <EmptyState
        icon={<PackageX />}
        title="This piece isn't available"
        body="It may have been retired from the collection. Explore similar designs instead."
        action={<Link to="/products" className="btn-primary">Browse jewellery</Link>}
      />
    );
  }
  if (error || !product || !variant) return <ErrorState message={error ?? 'Could not load this product.'} onRetry={reload} />;

  const saved = ids.includes(product.id);
  const inStock = variant.stock > 0;
  const guest = {
    variantId: variant.id, quantity: qty, productId: product.id, name: product.name, slug: product.slug,
    variantName: variant.name, price: variant.price, mrp: variant.mrp, image: product.images[0]?.url ?? null,
    maxQuantity: Math.min(10, variant.stock),
  };
  const off = variant.mrp > variant.price ? Math.round(((variant.mrp - variant.price) / variant.mrp) * 100) : 0;

  return (
    <div className="container-page pb-28 pt-4 lg:pb-0 lg:pt-6">
      <div className="hidden lg:block">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: product.category.name, to: `/category/${product.category.slug}` }, { label: product.name }]} />
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14 xl:gap-20 [&>*]:min-w-0">
        <Gallery product={product} />

        <div className="lg:pt-2">
          <Link to={`/products?brand=${product.brand.slug}`} className="eyebrow transition hover:text-ink">{product.brand.name}</Link>
          <h1 className="mt-3 text-balance text-display-sm sm:text-display-md">{product.name}</h1>
          <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-ink-soft transition hover:text-ink">
            <Stars value={product.ratingAvg} size={14} />
            {product.ratingCount ? <span><span className="font-medium text-ink">{product.ratingAvg.toFixed(1)}</span> · {product.ratingCount} reviews</span> : 'No reviews yet'}
          </a>

          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-[30px] font-semibold tracking-tight tabular-nums">{formatINR(variant.price)}</span>
            {off > 0 && (
              <>
                <span className="text-base tabular-nums text-ink-muted line-through">{formatINR(variant.mrp)}</span>
                <span className="rounded-md bg-maroon-50 px-2 py-0.5 text-xs font-semibold text-maroon-700">Save {formatINR(variant.mrp - variant.price)}</span>
              </>
            )}
          </div>
          <p className="mt-1 text-[13px] text-ink-muted">Inclusive of 3% GST · {variant.name}</p>

          <div className="mt-8 border-t border-ivory-200 pt-8">
            <VariantPicker variants={product.variants} selected={variant} onSelect={(v) => { setVariant(v); setQty(1); }} />
          </div>

          <div className="mt-8 space-y-4">
            <StockLine v={variant} />
            <div className="hidden gap-3 lg:flex">
              {inStock && <QuantityStepper value={qty} max={Math.max(1, Math.min(10, variant.stock))} onChange={setQty} />}
              <button className="btn-primary btn-lg flex-1" disabled={!inStock || adding === variant.id} onClick={() => add(guest)}>
                {adding === variant.id ? <Spinner className="h-4 w-4" /> : inStock ? 'Add to bag' : 'Out of stock'}
              </button>
              <WishlistButton saved={saved} busy={pending.includes(product.id)} onClick={() => toggle(product)} label={saved ? 'Remove from wishlist' : 'Save to wishlist'} className="!h-12 !w-12 shrink-0 border border-ivory-300 bg-white shadow-none" />
            </div>
            {inStock && (
              <button className="btn-outline btn-lg hidden w-full lg:flex" disabled={adding === variant.id} onClick={async () => (await add(guest, { silent: true })) && navigate('/cart')}>
                Buy now
              </button>
            )}
          </div>

          <div className="mt-8"><DeliveryCheck price={variant.price} /></div>

          <div className="mt-8 border-t border-ivory-200">
            <Accordion title="Description" defaultOpen>
              <p className="text-[15px] leading-7 text-ink-soft">{product.description}</p>
            </Accordion>
            <Accordion title="Specifications">
              <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-2.5 text-sm">
                {specs.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-muted">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
                <dt className="text-ink-muted">SKU</dt>
                <dd className="font-medium">{variant.sku}</dd>
              </dl>
            </Accordion>
            <Accordion title="Shipping & returns">
              <ul className="space-y-2 text-sm leading-6 text-ink-soft">
                <li>Standard insured delivery in 5 business days — free above {formatINR(FREE_SHIPPING_OVER)}, otherwise ₹99.</li>
                <li>Express insured delivery in 2 business days for ₹249.</li>
                <li>Returns accepted within 15 days of delivery in original condition. Lifetime exchange at the prevailing gold rate.</li>
              </ul>
            </Accordion>
            <Accordion title="Care">
              <p className="text-sm leading-6 text-ink-soft">Store pieces separately in the pouch provided. Avoid perfume, chlorine and harsh chemicals; wipe with a soft dry cloth after wear.</p>
            </Accordion>
          </div>
        </div>
      </div>

      <Reviews key={product.id} product={product} />

      {product.related.length > 0 && (
        <section className="mt-24">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <p className="eyebrow mb-2">You may also like</p>
              <h2 className="text-display-sm sm:text-display-md">More {product.category.name.toLowerCase()}</h2>
            </div>
            <Link to={`/category/${product.category.slug}`} className="hidden text-sm font-medium sm:inline">View all</Link>
          </div>
          <ProductRail products={product.related.slice(0, 8)} />
        </section>
      )}

      {/* Mobile sticky purchase bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ivory-200 bg-white/95 px-4 py-3 backdrop-blur pb-safe lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold tabular-nums">{formatINR(variant.price)}</p>
            <p className="truncate text-xs text-ink-muted">{variant.name}</p>
          </div>
          <WishlistButton saved={saved} busy={pending.includes(product.id)} onClick={() => toggle(product)} label={saved ? 'Remove from wishlist' : 'Save to wishlist'} className="!h-12 !w-12 shrink-0 border border-ivory-300 bg-white shadow-none" />
          <button className="btn-primary btn-lg min-w-[150px]" disabled={!inStock || adding === variant.id} onClick={() => add(guest)}>
            {adding === variant.id ? <Spinner className="h-4 w-4" /> : inStock ? 'Add to bag' : 'Sold out'}
          </button>
        </div>
      </div>
    </div>
  );
}
