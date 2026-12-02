import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Plus } from 'lucide-react';
import type { ProductCard as Card } from '@/api/types';
import { cardToGuestItem, useAddToCart, useWishlistToggle } from '@/lib/hooks';
import { formatINR } from '@/lib/format';
import { RatingBadge, Spinner } from './ui';

/** One badge at most, in priority order — keeps cards calm. */
function badgeFor(p: Card): { label: string; tone: string } | null {
  if (!p.inStock) return { label: 'Sold out', tone: 'bg-white/90 text-ink-soft' };
  if (p.isNewArrival) return { label: 'New', tone: 'bg-white/90 text-ink' };

  return null;
}

export function WishlistButton({ saved, busy, onClick, label, className = '' }: { saved: boolean; busy: boolean; onClick: () => void; label: string; className?: string }) {
  const [pop, setPop] = useState(false);
  return (
    <button
      onClick={() => {
        if (!saved) setPop(true);
        onClick();
      }}
      onAnimationEnd={() => setPop(false)}
      disabled={busy}
      aria-pressed={saved}
      aria-label={label}
      className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/90 lg:h-9 lg:w-9 text-ink shadow-ring backdrop-blur transition hover:bg-white ${className}`}
    >
      <Heart className={`h-[18px] w-[18px] transition ${saved ? 'fill-maroon-700 text-maroon-700' : ''} ${pop ? 'animate-pop' : ''}`} strokeWidth={1.75} />
    </button>
  );
}

export function ProductCard({ product, priority = false, showBadge = true }: { product: Card; priority?: boolean; showBadge?: boolean }) {
  const { ids, pending, toggle } = useWishlistToggle();
  const { add, adding } = useAddToCart();
  const saved = ids.includes(product.id);
  const [primary, secondary] = product.images;
  const guestItem = cardToGuestItem(product);
  const quickAdd = product.inStock && guestItem && product.variantCount === 1;
  const badge = showBadge || !product.inStock ? badgeFor(product) : null;

  return (
    <article className="group relative flex flex-col">
      <div className="relative overflow-hidden rounded-2xl bg-ivory-100">
        <Link to={`/product/${product.slug}`} className="block aspect-[4/5]" tabIndex={-1} aria-hidden>
          {primary && (
            <img
              src={primary.url}
              alt=""
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              className="h-full w-full object-cover object-center transition duration-700 ease-out group-hover:scale-[1.03]"
            />
          )}
          {secondary && (
            <img
              src={secondary.url}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-0 transition duration-500 ease-out group-hover:opacity-100"
            />
          )}
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {badge && <span className={`chip shadow-ring ${badge.tone}`}>{badge.label}</span>}
          {product.inStock && product.discountPercent > 0 && <span className="chip bg-maroon-800 text-white">−{product.discountPercent}%</span>}
        </div>
        <WishlistButton
          saved={saved}
          busy={pending.includes(product.id)}
          onClick={() => toggle(product)}
          label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute right-3 top-3 z-10"
        />
        {quickAdd && (
          <button
            onClick={() => add(guestItem!)}
            disabled={adding === guestItem!.variantId}
            className="absolute inset-x-3 bottom-3 z-10 flex h-10 items-center justify-center gap-1.5 rounded-lg bg-white/95 text-[13px] font-semibold text-ink shadow-ring backdrop-blur transition duration-200 ease-out hover:bg-white lg:translate-y-2 lg:opacity-0 lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100 lg:group-hover:translate-y-0 lg:group-hover:opacity-100"
            aria-label={`Add ${product.name} to bag`}
          >
            {adding === guestItem!.variantId ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span className="hidden sm:inline">Add to bag</span>
            <span className="sm:hidden">Add</span>
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">{product.brand.name}</p>
          <RatingBadge value={product.ratingAvg} count={product.ratingCount} />
        </div>
        <h3 className="mt-1.5 min-h-[2.6em] font-sans text-[14px] font-medium leading-[1.3] tracking-normal text-ink">
          <Link to={`/product/${product.slug}`} className="line-clamp-2 after:absolute after:inset-0 after:content-[''] focus:outline-none">
            {product.name}
          </Link>
        </h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[15px] font-semibold tabular-nums text-ink">
            {product.variantCount > 1 && <span className="mr-1 text-xs font-normal text-ink-muted">from</span>}
            {formatINR(product.price)}
          </span>
          {product.discountPercent > 0 && <span className="text-xs tabular-nums text-ink-muted line-through">{formatINR(product.mrp)}</span>}
        </div>
        <p className="mt-1 h-4 text-[12px] leading-4">
          {!product.inStock ? (
            <span className="text-ink-muted">Currently unavailable</span>
          ) : product.stockLeft <= 3 ? (
            <span className="font-medium text-amber-700">Only {product.stockLeft} left</span>
          ) : product.discountPercent > 0 ? (
            <span className="font-medium text-maroon-700">Save {formatINR(product.mrp - product.price)}</span>
          ) : null}
        </p>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div>
      <div className="skeleton aspect-[4/5] rounded-2xl" />
      <div className="space-y-2 pt-3">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-3 w-16" />
      </div>
    </div>
  );
}

export function ProductGrid({ products, loading, count = 8 }: { products?: Card[]; loading?: boolean; count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
      {loading
        ? Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
    </div>
  );
}

export function ProductRail({ products, showBadge = true }: { products: Card[]; showBadge?: boolean }) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0">
      {products.map((p) => (
        <div key={p.id} className="w-[44vw] shrink-0 snap-start sm:w-[30vw] lg:w-auto">
          <ProductCard product={p} showBadge={showBadge} />
        </div>
      ))}
    </div>
  );
}
