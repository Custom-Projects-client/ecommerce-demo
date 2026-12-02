import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { wishlistApi } from '@/api';
import { errorMessage } from '@/api/client';
import { Breadcrumbs, EmptyState, PageLoader, Price, RatingBadge, Spinner } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import { fetchWishlist, pushToast, setCart, setWishlist, useAppDispatch, useAppSelector } from '@/store';

export default function WishlistPage() {
  useDocumentTitle('Wishlist');
  const dispatch = useAppDispatch();
  const wishlist = useAppSelector((s) => s.wishlist.data);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    dispatch(fetchWishlist());
  }, [dispatch]);

  const moveToCart = async (productId: string, name: string) => {
    setBusy(productId);
    try {
      const { wishlist: wl, cart } = await wishlistApi.moveToCart(productId);
      dispatch(setWishlist(wl));
      dispatch(setCart(cart));
      dispatch(pushToast({ kind: 'success', message: `Moved ${name} to your bag`, action: { label: 'View bag', to: '/cart' } }));
    } catch (err) {
      dispatch(pushToast({ kind: 'error', message: errorMessage(err) }));
    } finally {
      setBusy(null);
    }
  };
  const remove = async (productId: string) => {
    setBusy(productId);
    try {
      dispatch(setWishlist(await wishlistApi.remove(productId)));
    } catch (err) {
      dispatch(pushToast({ kind: 'error', message: errorMessage(err) }));
    } finally {
      setBusy(null);
    }
  };

  if (!wishlist) return <PageLoader label="Loading your wishlist" />;
  if (!wishlist.items.length) {
    return (
      <EmptyState
        icon={<Heart className="h-9 w-9" />}
        title="Your wishlist is empty"
        body="Tap the heart on any piece to save it here for later."
        action={<Link to="/products" className="btn-primary">Discover jewellery</Link>}
      />
    );
  }

  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Wishlist' }]} />
      <h1 className="text-display-sm sm:text-display-md">Wishlist</h1>
      <p className="mb-6 mt-1 text-sm text-ink-muted">{wishlist.items.length} saved {wishlist.items.length === 1 ? 'piece' : 'pieces'}</p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {wishlist.items.map(({ id, product: p, addedAt }) => (
          <li key={id} className={`card flex gap-4 p-4 transition ${busy === p.id ? 'opacity-60' : ''}`}>
            <Link to={`/product/${p.slug}`} className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-ivory-100 min-[375px]:h-28 min-[375px]:w-24 sm:w-28">
              <img src={p.images[0]?.url} alt={p.images[0]?.alt ?? p.name} className="h-full w-full object-cover object-center" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Link to={`/product/${p.slug}`} className="line-clamp-2 font-medium hover:text-ink hover:underline">{p.name}</Link>
              <RatingBadge value={p.ratingAvg} count={p.ratingCount} />
              <Price price={p.price} mrp={p.mrp} />
              <p className="text-[11px] text-ink-muted">Saved {formatDate(addedAt)}</p>
              <div className="mt-auto flex gap-2 pt-2">
                {p.inStock ? (
                  p.variantCount > 1 ? (
                    <Link to={`/product/${p.slug}`} className="btn-primary h-10 flex-1 px-3 text-xs">Choose option</Link>
                  ) : (
                    <button className="btn-primary flex-1 px-3 py-2 text-xs" onClick={() => moveToCart(p.id, p.name)} disabled={busy === p.id}>
                      {busy === p.id ? <Spinner className="h-4 w-4" /> : <><ShoppingBag className="h-4 w-4" /> Move to bag</>}
                    </button>
                  )
                ) : (
                  <span className="flex h-10 flex-1 items-center justify-center rounded-full bg-ivory-100 px-3 text-center text-xs font-semibold text-ink-muted">Out of stock</span>
                )}
                <button className="btn-ghost h-10 w-10 p-0" onClick={() => remove(p.id)} disabled={busy === p.id} aria-label={`Remove ${p.name} from wishlist`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
