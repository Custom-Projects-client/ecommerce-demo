import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { cartApi, catalogApi } from '@/api';
import { errorMessage } from '@/api/client';
import type { Cart, Coupon } from '@/api/types';
import { Alert, Breadcrumbs, EmptyState, PageLoader, QuantityStepper, Spinner } from '@/components/ui';
import { couponLabel, formatINR, plural } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import { FREE_SHIPPING_OVER } from '@/lib/shipping';
import { fetchCart, pushToast, removeCartItem, setCart, updateCartItem, useAppDispatch, useAppSelector } from '@/store';
import { guestSubtotal } from '@/store/guestCart';

export function SummaryRows({ cart }: { cart: Cart }) {
  const t = cart.totals;
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between"><dt className="text-ink-soft">Subtotal ({plural(t.itemCount, 'item')})</dt><dd>{formatINR(t.subtotal)}</dd></div>
      {t.discount > 0 && (
        <div className="flex justify-between text-success"><dt>Coupon {cart.coupon?.code}</dt><dd>−{formatINR(t.discount)}</dd></div>
      )}
      <div className="flex justify-between"><dt className="text-ink-soft">Shipping</dt><dd>{t.shippingFee ? formatINR(t.shippingFee) : <span className="font-semibold text-success">Free</span>}</dd></div>
      <div className="flex justify-between border-t border-ivory-200 pt-3 text-base font-semibold"><dt>Total</dt><dd>{formatINR(t.total)}</dd></div>
      <p className="text-xs text-ink-muted">Includes {formatINR(t.taxAmount)} GST (3%)</p>
      {t.savings > 0 && <p className="rounded-lg bg-success/10 px-3 py-2 text-xs font-semibold text-success">You save {formatINR(t.savings)} on this order</p>}
    </dl>
  );
}

function CouponBox({ cart }: { cart: Cart }) {
  const dispatch = useAppDispatch();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offers, setOffers] = useState<Coupon[]>([]);
  const [showOffers, setShowOffers] = useState(false);
  useEffect(() => {
    catalogApi.coupons().then(setOffers).catch(() => setOffers([]));
  }, []);

  const apply = async (c: string) => {
    setBusy(true);
    setError(null);
    try {
      dispatch(setCart(await cartApi.applyCoupon(c)));
      dispatch(pushToast({ kind: 'success', message: `Coupon ${c.toUpperCase()} applied` }));
      setCode('');
      setShowOffers(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      dispatch(setCart(await cartApi.removeCoupon()));
    } finally {
      setBusy(false);
    }
  };

  if (cart.coupon) {
    return (
      <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${cart.coupon.valid ? 'border-success/30 bg-success/5' : 'border-danger/30 bg-danger/5'}`}>
        <Tag className={`h-4 w-4 ${cart.coupon.valid ? 'text-success' : 'text-danger'}`} />
        <div className="flex-1 text-sm">
          <p className="font-semibold">{cart.coupon.code}</p>
          <p className={cart.coupon.valid ? 'text-success' : 'text-danger'}>
            {cart.coupon.valid ? `You saved ${formatINR(cart.coupon.discount)}` : cart.coupon.message}
          </p>
        </div>
        <button className="btn-ghost h-8 w-8 p-0" onClick={remove} disabled={busy} aria-label="Remove coupon"><X className="h-4 w-4" /></button>
      </div>
    );
  }

  return (
    <div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) apply(code.trim()); }}>
        <input className="input uppercase" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Coupon code" />
        <button className="btn-outline shrink-0" disabled={busy || !code.trim()}>{busy ? <Spinner className="h-4 w-4" /> : 'Apply'}</button>
      </form>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
      {offers.length > 0 && (
        <button className="mt-1 inline-flex min-h-10 items-center text-xs font-semibold text-ink underline underline-offset-4" onClick={() => setShowOffers((s) => !s)}>
          {showOffers ? 'Hide offers' : `View ${offers.length} available offers`}
        </button>
      )}
      {showOffers && (
        <ul className="mt-3 space-y-2">
          {offers.map((o) => {
            const short = cart.totals.subtotal < o.minOrderValue;
            return (
              <li key={o.code} className="flex items-center gap-3 rounded-xl border border-dashed border-ivory-300 bg-ivory-100 p-3">
                <div className="flex-1 text-xs">
                  <p className="font-mono text-sm font-bold text-maroon-800">{o.code}</p>
                  <p className="text-ink-soft">{couponLabel(o)} · min. {formatINR(o.minOrderValue)}</p>
                  {short && <p className="text-ink-muted">Add {formatINR(o.minOrderValue - cart.totals.subtotal)} more to unlock</p>}
                </div>
                <button className="btn-outline h-10 px-4 text-xs" disabled={short || busy} onClick={() => apply(o.code)}>Apply</button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function GuestCart() {
  const guest = useAppSelector((s) => s.cart.guest);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const subtotal = guestSubtotal(guest);
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px] [&>*]:min-w-0">
      <ul className="space-y-3">
        {guest.map((g) => (
          <li key={g.variantId} className="card flex gap-4 p-4">
            <Link to={`/product/${g.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-ivory-100">
              {g.image && <img src={g.image} alt="" className="h-full w-full object-cover object-center" />}
            </Link>
            <div className="flex flex-1 flex-col">
              <Link to={`/product/${g.slug}`} className="font-medium hover:text-ink hover:underline">{g.name}</Link>
              <p className="text-xs text-ink-muted">{g.variantName}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                <QuantityStepper value={g.quantity} max={g.maxQuantity} onChange={(q) => dispatch(updateCartItem({ id: g.variantId, quantity: q }))} />
                <span className="font-semibold">{formatINR(g.price * g.quantity)}</span>
              </div>
            </div>
            <button className="btn-ghost h-10 w-10 self-start p-0" onClick={() => dispatch(removeCartItem(g.variantId))} aria-label={`Remove ${g.name}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <aside className="card h-fit space-y-4 p-6">
        <h2 className="text-lg">Order summary</h2>
        <div className="flex justify-between text-sm"><span className="text-ink-soft">Subtotal</span><span className="font-semibold">{formatINR(subtotal)}</span></div>
        <p className="text-xs text-ink-muted">
          {subtotal >= FREE_SHIPPING_OVER ? 'Your order qualifies for free insured shipping.' : `Add ${formatINR(FREE_SHIPPING_OVER - subtotal)} more for free shipping.`} Coupons and final totals are shown after you log in.
        </p>
        <button className="btn-primary btn-lg w-full" onClick={() => navigate('/login', { state: { from: '/checkout', message: 'Log in or create an account to check out. Your bag will be saved.' } })}>
          <Lock className="h-4 w-4" /> Log in to check out
        </button>
      </aside>
    </div>
  );
}

export default function CartPage() {
  useDocumentTitle('Shopping bag');
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, status } = useAppSelector((s) => s.auth);
  const { cart, guest, loading } = useAppSelector((s) => s.cart);
  const [busyItem, setBusyItem] = useState<string | null>(null);

  useEffect(() => {
    if (user) dispatch(fetchCart());
  }, [user, dispatch]);

  const change = async (id: string, quantity: number) => {
    setBusyItem(id);
    const res = await dispatch(updateCartItem({ id, quantity }));
    if (updateCartItem.rejected.match(res)) dispatch(pushToast({ kind: 'error', message: String(res.payload) }));
    setBusyItem(null);
  };
  const remove = async (id: string, name: string) => {
    setBusyItem(id);
    await dispatch(removeCartItem(id));
    dispatch(pushToast({ kind: 'info', message: `Removed ${name} from your bag` }));
    setBusyItem(null);
  };

  if (status !== 'ready' || (user && !cart && loading)) return <PageLoader label="Loading your bag" />;

  const empty = user ? !cart || cart.items.length === 0 : guest.length === 0;
  if (empty) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-9 w-9" />}
        title="Your bag is empty"
        body="Pieces you add will appear here. Start with our best sellers or browse by category."
        action={<div className="flex gap-2"><Link to="/products?sort=popular" className="btn-primary">Shop best sellers</Link><Link to="/wishlist" className="btn-outline">View wishlist</Link></div>}
      />
    );
  }

  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Shopping bag' }]} />
      <h1 className="mb-6 text-display-sm sm:text-display-md">Shopping bag</h1>
      {!user ? (
        <GuestCart />
      ) : (
        cart && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px] [&>*]:min-w-0">
            <div className="space-y-3">
              {cart.hasIssues && <Alert>Some items are out of stock or have less stock than you selected. Update them to continue.</Alert>}
              <ul className="space-y-3">
                {cart.items.map((i) => (
                  <li key={i.id} className={`card flex gap-4 p-4 transition ${busyItem === i.id ? 'opacity-60' : ''}`}>
                    <Link to={`/product/${i.product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-ivory-100 sm:h-28 sm:w-28">
                      {i.product.image && <img src={i.product.image.url} alt={i.product.image.alt} className="h-full w-full object-cover object-center" />}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{i.product.brand}</p>
                      <Link to={`/product/${i.product.slug}`} className="font-medium hover:text-ink hover:underline">{i.product.name}</Link>
                      <p className="text-xs text-ink-muted">{i.variantName}</p>
                      {i.issue === 'OUT_OF_STOCK' && <p className="mt-1 text-xs font-semibold text-danger">Out of stock — please remove</p>}
                      {i.issue === 'INSUFFICIENT_STOCK' && <p className="mt-1 text-xs font-semibold text-danger">Only {i.stock} left — reduce quantity</p>}
                      {!i.issue && i.stock <= 3 && <p className="mt-1 text-xs font-semibold text-ink-muted">Only {i.stock} left</p>}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                        <QuantityStepper value={i.quantity} max={Math.max(i.maxQuantity, 1)} onChange={(q) => change(i.id, q)} disabled={busyItem === i.id || i.issue === 'OUT_OF_STOCK'} />
                        <div className="text-right">
                          <p className="font-semibold">{formatINR(i.lineTotal)}</p>
                          {i.mrp > i.unitPrice && <p className="text-xs text-ink-muted line-through">{formatINR(i.mrp * i.quantity)}</p>}
                        </div>
                      </div>
                    </div>
                    <button className="btn-ghost h-10 w-10 self-start p-0" onClick={() => remove(i.id, i.product.name)} disabled={busyItem === i.id} aria-label={`Remove ${i.product.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <Link to="/products" className="link inline-block pt-2 text-sm">← Continue shopping</Link>
            </div>
            <aside className="h-fit space-y-5 lg:sticky lg:top-36">
              <div className="card space-y-5 p-6">
                <h2 className="text-lg">Order summary</h2>
                <CouponBox cart={cart} />
                <SummaryRows cart={cart} />
                {cart.totals.subtotal - cart.totals.discount < FREE_SHIPPING_OVER && (
                  <p className="text-xs text-ink-muted">Add {formatINR(FREE_SHIPPING_OVER - (cart.totals.subtotal - cart.totals.discount))} more for free standard shipping.</p>
                )}
                <button className="btn-primary btn-lg w-full" disabled={cart.hasIssues} onClick={() => navigate('/checkout')}>
                  Proceed to checkout <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <p className="flex items-center justify-center gap-2 text-xs text-ink-muted"><Lock className="h-3.5 w-3.5" /> Secure checkout · simulated payments only</p>
            </aside>
          </div>
        )
      )}
    </div>
  );
}
