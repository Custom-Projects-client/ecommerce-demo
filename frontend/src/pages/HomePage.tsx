import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, ChevronLeft, ChevronRight, Pause, Play, Star } from 'lucide-react';
import { catalogApi } from '@/api';
import type { Banner, Brand, HomeData, ProductCard as Card } from '@/api/types';
import { BannerImage } from '@/components/BannerImage';
import { Newsletter, TRUST } from '@/components/Footer';
import { ProductCard, ProductCardSkeleton } from '@/components/ProductCard';
import { ErrorState } from '@/components/ui';
import { useAsync, useDocumentTitle } from '@/lib/hooks';
import { mediaUrl } from '@/lib/media';
import { useAppSelector } from '@/store';

/** Horizontal focal point of the hero art (matches HERO_FOCAL_X in the API's media generator). */
const HERO_FOCAL = '68% 50%';
const themeOf = (url: string) => url.match(/\/media\/banner\/([a-z-]+)\.svg/)?.[1] ?? 'bridal';
const art = (theme: string, q: string) => mediaUrl(`/media/banner/${theme}.svg?${q}`);
const NIGHT = 'bg-[#0E0B0A]';

/* ================================================================ shared */

function Eyebrow({ index, children, light = false }: { index?: string; children: React.ReactNode; light?: boolean }) {
  return (
    <p className={`flex items-center gap-3 text-[12px] font-semibold uppercase tracking-[0.18em] ${light ? 'text-white/60' : 'text-ink-muted'}`}>
      {index && <span className={`tabular-nums ${light ? 'text-white' : 'text-ink'}`}>{index}</span>}
      {index && <span className={`h-px w-6 ${light ? 'bg-white/25' : 'bg-ivory-300'}`} aria-hidden />}
      {children}
    </p>
  );
}

function Header({ index, eyebrow, title, link, light = false, actions }: { index?: string; eyebrow: string; title: string; link?: { to: string; label: string }; light?: boolean; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 lg:mb-12">
      <div className="max-w-2xl">
        <Eyebrow index={index} light={light}>{eyebrow}</Eyebrow>
        <h2 className={`mt-4 text-balance text-[clamp(1.75rem,1.2rem+2.2vw,3rem)] font-semibold leading-[1.06] tracking-[-0.03em] ${light ? 'text-white' : ''}`}>{title}</h2>
      </div>
      <div className="flex items-center gap-2">
        {actions}
        {link && (
          <Link to={link.to} className={`group hidden items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium transition sm:inline-flex ${light ? 'text-white ring-1 ring-white/25 hover:bg-white hover:text-ink' : 'ring-1 ring-ivory-300 hover:bg-ink hover:text-white hover:ring-ink'}`}>
            {link.label} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

const Section = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <section className={`container-page mt-24 lg:mt-36 ${className}`}>{children}</section>
);

function MobileLink({ to, label }: { to: string; label: string }) {
  return <Link to={to} className="mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold ring-1 ring-ivory-300 sm:hidden">{label} <ArrowRight className="h-4 w-4" /></Link>;
}

function Grid({ items, count = 4 }: { items: Card[]; count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-10 min-[425px]:gap-x-4 lg:grid-cols-4 lg:gap-x-6">
      {items.slice(0, count).map((p, i) => (
        <div key={p.id} className={i >= 4 ? 'hidden lg:block' : undefined}><ProductCard product={p} /></div>
      ))}
    </div>
  );
}

/* ================================================================ hero (full-bleed, dark) */

const INTERVAL = 7000;

function HeroCopy({ b, i, n }: { b: Banner; i: number; n: number }) {
  return (
    <div className="max-w-[460px] animate-fade-up" aria-live="polite">
      <Eyebrow light index={`${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`}>Collection</Eyebrow>
      <h1 className="mt-5 text-balance text-[clamp(2.4rem,1.6rem+3.6vw,4.75rem)] font-semibold leading-[1.0] tracking-[-0.04em] text-white">{b.title}</h1>
      <p className="mt-5 max-w-sm text-[17px] leading-7 text-white/70">{b.subtitle}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to={b.ctaLink} className="btn btn-lg bg-white text-ink hover:bg-white/90">
          {b.ctaLabel} <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/products?sort=newest" className="btn btn-lg text-white ring-1 ring-white/30 hover:bg-white/10">New arrivals</Link>
      </div>
    </div>
  );
}

function Hero({ banners }: { banners: Banner[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const stopped = paused || hover;
  useEffect(() => {
    if (banners.length < 2 || stopped) return;
    const t = setTimeout(() => setI((x) => (x + 1) % banners.length), INTERVAL);
    return () => clearTimeout(t);
  }, [banners.length, stopped, i]);
  const b = banners[i];
  if (!b) return null;
  const go = (n: number) => setI((n + banners.length) % banners.length);

  return (
    <section className={`relative overflow-hidden ${NIGHT} text-white`} aria-roledescription="carousel" aria-label="Featured collections" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {/* Portrait art (centred subject) below lg; focal-point hero art from lg with the headline in its clear left third */}
      <div className="relative aspect-[4/5] overflow-hidden min-[425px]:aspect-[5/4] md:aspect-[16/10] lg:aspect-auto lg:h-[clamp(600px,calc(100vh-112px),820px)]">
        {banners.map((x, idx) => {
          const t = themeOf(x.imageUrl);
          return (
            <picture key={x.id}>
              <source media="(min-width: 1024px)" srcSet={art(t, 'layout=hero&tone=dark')} />
              <img
                src={art(t, 'tone=dark')}
                alt=""
                loading={idx === 0 ? 'eager' : 'lazy'}
                style={{ '--focal': HERO_FOCAL } as React.CSSProperties}
                className={`banner-image absolute inset-0 transition-[opacity,transform] duration-[1100ms] ease-out lg:[object-position:var(--focal)] ${idx === i ? 'scale-100 opacity-100' : 'scale-[1.03] opacity-0'}`}
              />
            </picture>
          );
        })}
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-1/2 bg-[linear-gradient(90deg,rgba(14,11,10,.55),rgba(14,11,10,0))] lg:block" aria-hidden />
        <div className="absolute inset-0 hidden lg:block">
          <div className="container-page flex h-full flex-col justify-center">
            <HeroCopy key={b.id} b={b} i={i} n={banners.length} />
          </div>
        </div>
        {banners.length > 1 && (
          <div className="absolute bottom-4 right-4 flex gap-2 sm:bottom-5 sm:right-6 lg:bottom-10 lg:right-10">
            {[
              { label: 'Previous collection', icon: ChevronLeft, onClick: () => go(i - 1) },
              { label: paused ? 'Play slideshow' : 'Pause slideshow', icon: paused ? Play : Pause, onClick: () => setPaused((p) => !p) },
              { label: 'Next collection', icon: ChevronRight, onClick: () => go(i + 1) },
            ].map(({ label, icon: Icon, onClick }) => (
              <button key={label} onClick={onClick} aria-label={label} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white hover:text-ink">
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="container-page pb-10 pt-8 lg:hidden">
        <HeroCopy key={b.id} b={b} i={i} n={banners.length} />
      </div>
      {banners.length > 1 && (
        <div className="border-t border-white/10">
          <div className="container-page grid grid-cols-3" role="tablist" aria-label="Choose collection">
            {banners.map((x, idx) => {
              const active = idx === i;
              return (
                <button key={x.id} role="tab" aria-selected={active} onClick={() => setI(idx)} className={`relative py-4 pr-3 text-left transition sm:py-5 ${active ? 'text-white' : 'text-white/45 hover:text-white/80'}`}>
                  <span className="absolute inset-x-0 top-0 h-px overflow-hidden bg-white/10">
                    <span key={active ? `${x.id}-${stopped}` : 'idle'} className={`block h-full bg-white ${active ? (stopped ? 'w-full' : 'animate-[grow_7s_linear_forwards]') : 'w-0'}`} />
                  </span>
                  <span className="block text-[11px] tabular-nums tracking-[0.18em]">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="mt-1 line-clamp-1 text-[13px] font-medium sm:text-sm">{x.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/* ================================================================ values ticker */

function Ticker() {
  const items = TRUST.map((t) => t.title).concat(['Free insured shipping above ₹5,000', 'Made by karigars across India']);
  const row = (
    <ul className="flex shrink-0 items-center gap-10 pr-10" aria-hidden>
      {items.map((t) => (
        <li key={t} className="flex items-center gap-10 whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-soft">
          {t}<span className="h-1 w-1 rounded-full bg-gold-500" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="overflow-hidden border-b border-ivory-200 bg-white py-4">
      <p className="sr-only">{items.join(', ')}</p>
      <div className="flex w-max animate-[ticker_45s_linear_infinite] hover:[animation-play-state:paused]">{row}{row}</div>
    </div>
  );
}

/* ================================================================ categories (bento) */

function Categories({ categories }: { categories: HomeData['categories'] }) {
  const ordered = [...categories].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  const lead = ordered.find((c) => c.slug === 'necklaces') ?? ordered[0];
  const tiles = ordered.filter((c) => c.id !== lead.id).slice(0, 4);
  const Tile = ({ c, big = false }: { c: HomeData['categories'][number]; big?: boolean }) => (
    <Link to={`/category/${c.slug}`} className="group relative block h-full">
      <BannerImage src={c.imageUrl} frame={big ? 'aspect-square lg:aspect-auto lg:h-full' : 'aspect-square'} rounded="rounded-2xl" zoomOnHover className="h-full" />
      <span className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 rounded-xl bg-white/95 px-3 py-2 shadow-ring backdrop-blur transition group-hover:bg-white sm:bottom-4 sm:left-4 sm:right-auto sm:min-w-[190px] sm:px-3.5 sm:py-2.5">
        <span className="min-w-0">
          <span className={`block truncate font-semibold ${big ? 'text-[15px] sm:text-[17px]' : 'text-[13px] sm:text-[15px]'}`}>{c.name}</span>
          <span className="block text-[11px] text-ink-muted sm:text-xs">{c.productCount} designs</span>
        </span>
        <ArrowUpRight className="h-4 w-4 shrink-0 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
  return (
    <Section>
      <Header index="01" eyebrow="Categories" title="Find the piece that feels like you" link={{ to: '/categories', label: 'All categories' }} />
      <div className="grid grid-cols-2 gap-3 min-[425px]:gap-4 lg:h-[640px] lg:grid-cols-4 lg:grid-rows-2 lg:gap-5">
        <div className="col-span-2 lg:row-span-2"><Tile c={lead} big /></div>
        {tiles.map((c) => <div key={c.id} className="lg:h-full lg:[&_.aspect-square]:aspect-auto lg:[&_.aspect-square]:h-full"><Tile c={c} /></div>)}
      </div>
      <MobileLink to="/categories" label="All categories" />
    </Section>
  );
}

/* ================================================================ collections (dark bento) */

function Collections({ banners }: { banners: Banner[] }) {
  if (banners.length < 3) return null;
  const [a, b, c] = banners;
  const Tile = ({ x, tall = false }: { x: Banner; tall?: boolean }) => (
    <Link to={x.ctaLink} className="group relative block h-full overflow-hidden rounded-2xl">
      <BannerImage src={art(themeOf(x.imageUrl), 'tone=dark')} wideFrom={tall ? undefined : 'md'} frame={tall ? 'aspect-[4/5] lg:aspect-auto lg:h-full' : 'aspect-[4/5] sm:aspect-[16/10] lg:aspect-auto lg:h-full'} rounded="rounded-2xl" zoomOnHover className="h-full" />
      <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(14,11,10,.8),rgba(14,11,10,0))] p-5 pt-16 sm:p-7 sm:pt-20">
        <h3 className="text-[22px] font-semibold tracking-tight text-white sm:text-2xl">{x.title}</h3>
        <p className="mt-1 max-w-xs text-sm text-white/70">{x.subtitle}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
          {x.ctaLabel} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
  return (
    <section className={`mt-24 ${NIGHT} py-20 text-white lg:mt-36 lg:py-28`}>
      <div className="container-page">
        <Header index="03" eyebrow="Collections" title="Stories told in gold and silver" light />
        <div className="grid gap-4 lg:h-[720px] lg:grid-cols-12 lg:grid-rows-2 lg:gap-5">
          <div className="lg:col-span-7 lg:row-span-2"><Tile x={a} tall /></div>
          <div className="lg:col-span-5"><Tile x={b} /></div>
          <div className="lg:col-span-5"><Tile x={c} /></div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================ rail with controls */

function Rail({ index, eyebrow, title, items, to }: { index: string; eyebrow: string; title: string; items: Card[]; to: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' });
  if (!items.length) return null;
  const ctl = 'flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-ivory-300 transition hover:bg-ink hover:text-white hover:ring-ink';
  return (
    <Section>
      <Header
        index={index}
        eyebrow={eyebrow}
        title={title}
        link={{ to, label: 'View all' }}
        actions={
          <div className="hidden gap-2 lg:flex">
            <button onClick={() => scroll(-1)} className={ctl} aria-label="Scroll left"><ArrowLeft className="h-4 w-4" /></button>
            <button onClick={() => scroll(1)} className={ctl} aria-label="Scroll right"><ArrowRight className="h-4 w-4" /></button>
          </div>
        }
      />
      <div ref={ref} className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-2 scrollbar-none min-[425px]:gap-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:gap-6 lg:px-0">
        {items.map((p) => (
          <div key={p.id} className="w-[calc(50%-6px)] shrink-0 snap-start min-[425px]:w-[calc(50%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-18px)]">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
      <MobileLink to={to} label="View all" />
    </Section>
  );
}

/* ================================================================ brand statement */

function Statement({ data }: { data: HomeData }) {
  const designs = data.categories.reduce((s, c) => s + c.productCount, 0);
  const uniq = [...new Map([...data.featured, ...data.trending, ...data.newArrivals, ...data.bestSellers].filter((p) => p.ratingCount).map((p) => [p.id, p])).values()];
  const count = uniq.reduce((s, p) => s + p.ratingCount, 0);
  const avg = count ? uniq.reduce((s, p) => s + p.ratingAvg * p.ratingCount, 0) / count : 0;
  return (
    <Section>
      <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="relative lg:col-span-6">
          <BannerImage src="/media/banner/everyday.svg" frame="aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5]" rounded="rounded-3xl" />
          <div className="absolute -bottom-6 right-4 hidden w-56 rounded-2xl bg-white p-5 shadow-pop ring-1 ring-ivory-200 sm:block lg:-right-8">
            <p className="font-display text-4xl font-semibold tracking-tight">{avg ? avg.toFixed(1) : '–'}</p>
            <div className="mt-1 flex gap-0.5">{Array.from({ length: 5 }, (_, k) => <Star key={k} className={`h-3.5 w-3.5 ${k < Math.round(avg) ? 'fill-gold-500 text-gold-500' : 'fill-ivory-200 text-ivory-300'}`} />)}</div>
            <p className="mt-2 text-xs text-ink-muted">From {count} reviews of the pieces on this page</p>
          </div>
        </div>
        <div className="lg:col-span-6">
          <Eyebrow index="05">Our craft</Eyebrow>
          <h2 className="mt-5 text-balance text-[clamp(2rem,1.3rem+2.8vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.035em]">Made by hand. Priced in the open.</h2>
          <p className="mt-6 max-w-lg text-[17px] leading-8 text-ink-soft">
            Every piece is shaped by karigar families in Mumbai, Coimbatore and Jaipur, then BIS hallmarked with its own HUID. Metal, making
            charges and stones are shown separately — no surprises at checkout.
          </p>
          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-ivory-200 pt-8 sm:gap-8">
            {[[`${designs}+`, 'Hallmarked designs'], [String(data.categories.length), 'Categories'], ['15', 'Day easy returns']].map(([v, l]) => (
              <div key={l}>
                <dd className="font-display text-[clamp(1.75rem,1.3rem+1.6vw,2.75rem)] font-semibold tracking-tight">{v}</dd>
                <dt className="mt-1 text-[13px] text-ink-muted">{l}</dt>
              </div>
            ))}
          </dl>
          <Link to="/about" className="btn-outline btn-lg mt-10 rounded-full">Read our story <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </Section>
  );
}

/* ================================================================ best sellers (ranked) */

function BestSellers({ items }: { items: Card[] }) {
  if (!items.length) return null;
  return (
    <Section>
      <Header index="07" eyebrow="Best sellers" title="The pieces everyone comes back for" link={{ to: '/products?sort=popular', label: 'Shop best sellers' }} />
      <ol className="grid grid-cols-2 gap-x-3 gap-y-10 min-[425px]:gap-x-4 lg:grid-cols-4 lg:gap-x-6">
        {items.slice(0, 4).map((p, i) => (
          <li key={p.id}>
            <p className="mb-4 flex items-end gap-3 border-b border-ivory-200 pb-3">
              <span className="font-display text-[40px] font-semibold leading-none tracking-[-0.04em] text-ivory-300 sm:text-5xl">{String(i + 1).padStart(2, '0')}</span>
              <span className="truncate pb-1 text-xs text-ink-muted">{p.category.name}</span>
            </p>
            <ProductCard product={p} />
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* ================================================================ recommended (real API, personalised from the wishlist) */

function Recommended({ exclude }: { exclude: string[] }) {
  const wish = useAppSelector((s) => s.wishlist.data);
  const fav = useMemo(() => {
    const counts = new Map<string, { n: number; name: string }>();
    for (const it of wish?.items ?? []) {
      const c = it.product.category;
      counts.set(c.slug, { n: (counts.get(c.slug)?.n ?? 0) + 1, name: c.name });
    }
    return [...counts.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  }, [wish]);
  const slug = fav?.[0];
  const { data, loading } = useAsync(() => catalogApi.products({ sort: 'rating', inStock: true, limit: 12, ...(slug ? { category: slug } : {}) }), [slug]);
  const items = (data?.items ?? []).filter((p) => !exclude.includes(p.id)).slice(0, 4);
  if (!loading && !items.length) return null;
  return (
    <Section>
      <Header
        index="08"
        eyebrow={slug ? 'Recommended for you' : 'Highly rated'}
        title={slug ? `More ${fav![1].name.toLowerCase()}, inspired by your wishlist` : 'Top-rated pieces, in stock now'}
        link={{ to: slug ? `/category/${slug}?sort=rating` : '/products?sort=rating&inStock=true', label: 'See more' }}
      />
      {loading ? <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4 lg:gap-x-6">{Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}</div> : <Grid items={items} />}
    </Section>
  );
}

/* ================================================================ brands */

function Brands({ brands }: { brands: Brand[] }) {
  if (!brands.length) return null;
  return (
    <Section>
      <Header index="09" eyebrow="Our houses" title="Ten ateliers. One standard of craft." />
      <ul className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 min-[425px]:gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {brands.map((b) => (
          <li key={b.id}>
            <Link to={`/products?brand=${b.slug}`} className="group flex h-full items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-ivory-200 transition hover:-translate-y-0.5 hover:shadow-lift hover:ring-ivory-300 sm:p-5">
              <img src={b.logoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover object-center sm:h-12 sm:w-12" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{b.name}</span>
                <span className="text-xs text-ink-muted">{b.productCount} designs</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ================================================================ reviews (snap carousel) */

function Reviews({ reviews }: { reviews: HomeData['reviews'] }) {
  if (!reviews.length) return null;
  return (
    <Section>
      <Header index="10" eyebrow="Reviews" title="Worn and loved across India" />
      <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scrollbar-none sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-0">
        {reviews.slice(0, 6).map((r, i) => (
          <figure key={r.id} className={`flex w-[85%] shrink-0 snap-start flex-col rounded-3xl bg-white p-7 ring-1 ring-ivory-200 sm:w-[60%] sm:p-8 lg:w-auto ${i >= 3 ? 'lg:hidden' : ''}`}>
            <div className="flex gap-0.5" aria-label={`${r.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, k) => <Star key={k} className={`h-4 w-4 ${k < r.rating ? 'fill-gold-500 text-gold-500' : 'fill-ivory-200 text-ivory-300'}`} />)}
            </div>
            <blockquote className="mt-5 flex-1 text-[17px] leading-8 tracking-[-0.01em] text-ink sm:text-[18px]">“{r.comment}”</blockquote>
            <figcaption className="mt-8 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white">{r.author[0]}</span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="flex items-center gap-1.5 font-semibold">{r.author}{r.isVerifiedPurchase && <BadgeCheck className="h-4 w-4 text-success" aria-label="Verified purchase" />}</span>
                <Link to={`/product/${r.product.slug}`} className="block truncate text-ink-muted transition hover:text-ink">{r.city ? `${r.city} · ` : ''}{r.product.name}</Link>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

/* ================================================================ newsletter (dark) */

function NewsletterBand() {
  return (
    <section className="container-page mt-24 lg:mt-36">
      <div className={`grid overflow-hidden rounded-3xl ${NIGHT} text-white lg:grid-cols-2`}>
        <div className="flex flex-col justify-center p-7 sm:p-12 lg:p-16">
          <Eyebrow index="11" light>Newsletter</Eyebrow>
          <h2 className="mt-5 text-balance text-[clamp(1.75rem,1.2rem+2.2vw,3rem)] font-semibold leading-[1.06] tracking-[-0.03em]">Be first to see every new collection</h2>
          <p className="mt-4 max-w-md text-[16px] leading-7 text-white/65">Launch previews, festive offers and styling notes, a few times a month. Unsubscribe in one click.</p>
          <div className="mt-8"><Newsletter dark /></div>
          <p className="mt-3 text-xs text-white/45">By subscribing you agree to our <Link to="/privacy-policy" className="underline underline-offset-4 hover:text-white">privacy policy</Link>.</p>
        </div>
        <BannerImage src={art('coins', 'tone=dark')} frame="aspect-[16/11] lg:aspect-auto lg:h-full lg:min-h-[480px]" rounded="rounded-none" />
      </div>
    </section>
  );
}

/* ================================================================ page */

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className={`aspect-[4/5] ${NIGHT} min-[425px]:aspect-[5/4] md:aspect-[16/10] lg:aspect-auto lg:h-[680px]`} />
      <div className="container-page mt-24 grid grid-cols-2 gap-5 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}</div>
    </div>
  );
}

export default function HomePage() {
  useDocumentTitle('');
  const { data, error, loading, reload } = useAsync<HomeData>(() => catalogApi.home(), []);
  const brands = useAsync<Brand[]>(() => catalogApi.brands(), []);
  if (loading) return <HomeSkeleton />;
  if (error || !data) return <ErrorState message={error ?? 'Could not load the store.'} onRetry={reload} />;
  const shown = [...data.featured, ...data.bestSellers].map((p) => p.id);
  const collections = [...data.promoBanners, ...data.heroBanners].slice(0, 3);

  return (
    <div className="pb-4">
      <Hero banners={data.heroBanners} />
      <Ticker />
      <Categories categories={data.categories} />
      <Section>
        <Header index="02" eyebrow="Featured" title="Handpicked by our designers" link={{ to: '/products', label: 'View all' }} />
        <Grid items={data.featured} />
        <MobileLink to="/products" label="View all" />
      </Section>
      <Collections banners={collections} />
      <Rail index="04" eyebrow="Trending now" title="What everyone is wearing" items={data.trending} to="/products?sort=rating" />
      <Statement data={data} />
      <Section>
        <Header index="06" eyebrow="New arrivals" title="Just landed" link={{ to: '/products?sort=newest', label: 'Shop new in' }} />
        <Grid items={data.newArrivals} count={8} />
        <MobileLink to="/products?sort=newest" label="Shop new in" />
      </Section>
      <BestSellers items={data.bestSellers} />
      <Recommended exclude={shown} />
      <Brands brands={brands.data ?? []} />
      <Reviews reviews={data.reviews} />
      <NewsletterBand />
    </div>
  );
}
