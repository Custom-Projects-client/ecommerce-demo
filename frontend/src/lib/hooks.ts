import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { errorMessage, errorStatus } from '@/api/client';
import type { ProductCard } from '@/api/types';
import { addToCart, pushToast, showBagDrawer, toggleWishlist, useAppDispatch, useAppSelector } from '@/store';
import type { GuestItem } from '@/store/guestCart';

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Swarnika` : 'Swarnika — Fine Jewellery';
  }, [title]);
}

/** Loads data for a page with loading / error / retry state. Re-runs when `deps` change. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: string | null; status?: number; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  });
  const [tick, setTick] = useState(0);
  const latest = useRef(0);
  useEffect(() => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null, status: undefined }));
    fn()
      .then((data) => id === latest.current && setState({ data, error: null, loading: false }))
      .catch(
        (err) =>
          id === latest.current && setState({ data: null, error: errorMessage(err), status: errorStatus(err), loading: false }),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((data: T) => setState({ data, error: null, loading: false }), []);
  return { ...state, reload, setData };
}

export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Redirects to login (remembering where the shopper was) when an action needs an account. */
export function useRequireLogin() {
  const user = useAppSelector((s) => s.auth.user);
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(
    (message = 'Please log in to continue') => {
      if (user) return true;
      navigate('/login', { state: { from: location.pathname + location.search, message } });
      return false;
    },
    [user, navigate, location],
  );
}

export function useWishlistToggle() {
  const dispatch = useAppDispatch();
  const ids = useAppSelector((s) => s.wishlist.data?.productIds ?? []);
  const pending = useAppSelector((s) => s.wishlist.pending);
  const requireLogin = useRequireLogin();
  const toggle = useCallback(
    async (product: { id: string; name: string }) => {
      if (!requireLogin('Log in to save pieces to your wishlist')) return;
      const inList = ids.includes(product.id);
      const res = await dispatch(toggleWishlist({ productId: product.id, inList }));
      if (toggleWishlist.fulfilled.match(res)) {
        dispatch(
          pushToast({
            kind: 'success',
            message: inList ? `Removed ${product.name} from your wishlist` : `Saved ${product.name} to your wishlist`,
            action: inList ? undefined : { label: 'View', to: '/wishlist' },
          }),
        );
      } else {
        dispatch(pushToast({ kind: 'error', message: String(res.payload ?? 'Could not update wishlist') }));
      }
    },
    [dispatch, ids, requireLogin],
  );
  return { ids, pending, toggle };
}

export function useAddToCart() {
  const dispatch = useAppDispatch();
  const adding = useAppSelector((s) => s.cart.adding);
  const add = useCallback(
    async (item: GuestItem, opts?: { silent?: boolean }) => {
      const res = await dispatch(addToCart(item));
      if (addToCart.fulfilled.match(res)) {
        if (!opts?.silent) dispatch(showBagDrawer(item));
        return true;
      }
      dispatch(pushToast({ kind: 'error', message: String(res.payload ?? errorMessage(res.error)) }));
      return false;
    },
    [dispatch],
  );
  return { add, adding };
}

/** Builds the guest-cart snapshot for a product card's default variant. */
export function cardToGuestItem(p: ProductCard): GuestItem | null {
  if (!p.defaultVariantId) return null;
  return {
    variantId: p.defaultVariantId,
    quantity: 1,
    productId: p.id,
    name: p.name,
    slug: p.slug,
    variantName: 'Default option',
    price: p.price,
    mrp: p.mrp,
    image: p.images[0]?.url ?? null,
    maxQuantity: 10,
  };
}
