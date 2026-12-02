import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banknote, Check, CreditCard, Lock, MapPin, Plus, Smartphone, Truck } from 'lucide-react';
import { customerApi, orderApi } from '@/api';
import { errorCode, errorMessage } from '@/api/client';
import type { Address, PaymentMethod } from '@/api/types';
import { AddressForm, AddressText } from '@/components/AddressForm';
import { Alert, PageLoader, Spinner } from '@/components/ui';
import { formatDate, formatINR } from '@/lib/format';
import { useDocumentTitle } from '@/lib/hooks';
import { addBusinessDays } from '@/lib/shipping';
import { fetchCart, pushToast, setShipping, useAppDispatch, useAppSelector } from '@/store';
import { SummaryRows } from './CartPage';

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="mb-4 flex items-center gap-3 text-lg">
        <span className={`flex h-8 w-8 items-center justify-center rounded-full font-sans text-sm font-bold ${done ? 'bg-success text-white' : 'bg-ink text-white'}`}>
          {done ? <Check className="h-4 w-4" /> : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; body: string; icon: typeof Banknote }[] = [
  { value: 'UPI', label: 'UPI', body: 'Google Pay, PhonePe, Paytm or any UPI app (simulated)', icon: Smartphone },
  { value: 'CARD', label: 'Credit / Debit card', body: 'Visa, Mastercard, RuPay (simulated)', icon: CreditCard },
  { value: 'COD', label: 'Cash on Delivery', body: 'Pay in cash or UPI when your order arrives', icon: Banknote },
];

export default function CheckoutPage() {
  useDocumentTitle('Checkout');
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { cart, shipping } = useAppSelector((s) => s.cart);
  const user = useAppSelector((s) => s.auth.user)!;
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shippingBusy, setShippingBusy] = useState(false);

  useEffect(() => {
    dispatch(fetchCart());
    customerApi.addresses().then((r) => {
      setAddresses(r.items);
      setAddressId(r.items.find((a) => a.isDefault)?.id ?? r.items[0]?.id ?? null);
      setAdding(r.items.length === 0);
    });
  }, [dispatch]);

  if (!cart || !addresses) return <PageLoader label="Preparing checkout" />;
  if (cart.items.length === 0) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="text-4xl">Your bag is empty</h1>
        <p className="mt-2 text-ink-soft">Add something you love before checking out.</p>
        <Link to="/products" className="btn-primary mt-6">Continue shopping</Link>
      </div>
    );
  }

  const changeShipping = async (m: typeof shipping) => {
    setShippingBusy(true);
    await dispatch(setShipping(m));
    setShippingBusy(false);
  };

  const place = async () => {
    if (!addressId) return setError('Choose a delivery address');
    setPlacing(true);
    setError(null);
    try {
      const order = await orderApi.create({ addressId, shippingMethod: shipping, paymentMethod: payment, notes: notes.trim() || undefined });
      dispatch(fetchCart());
      navigate(`/checkout/order/${order.id}`, { replace: true, state: { justPlaced: true } });
    } catch (err) {
      setError(errorMessage(err));
      if (['CART_ISSUES', 'INSUFFICIENT_STOCK', 'INVALID_COUPON'].includes(errorCode(err) ?? '')) {
        dispatch(fetchCart());
        dispatch(pushToast({ kind: 'error', message: 'Your bag changed. Please review it.', action: { label: 'Open bag', to: '/cart' } }));
      }
    } finally {
      setPlacing(false);
    }
  };

  const selected = addresses.find((a) => a.id === addressId);
  const option = cart.shippingOptions.find((o) => o.method === shipping);
  const eta = option ? addBusinessDays(new Date(), option.days) : null;

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-display-sm sm:text-display-md">Checkout</h1>
        <p className="hidden items-center gap-2 text-sm text-ink-muted sm:flex"><Lock className="h-4 w-4" /> Secure checkout</p>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px] [&>*]:min-w-0">
        <div className="space-y-5">
          <section className="card flex items-center gap-4 p-5 text-sm">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ivory-100 font-semibold text-ink">{user.firstName[0]}</span>
            <div className="flex-1">
              <p className="font-semibold">{user.firstName} {user.lastName}</p>
              <p className="text-ink-muted">{user.email} · +91 {user.phone}</p>
            </div>
          </section>

          <Step n={1} title="Delivery address" done={Boolean(selected) && !adding}>
            {addresses.length > 0 && !adding && (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition ${addressId === a.id ? 'border-ink bg-ivory-100/60' : 'border-ivory-200 hover:border-ink/30'}`}
                  >
                    <input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} className="mt-1 h-4 w-4 accent-ink" />
                    <span>
                      <span className="chip mb-1 bg-ivory-100 text-ink-soft">{a.type}{a.isDefault ? ' · Default' : ''}</span>
                      <AddressText a={a} />
                    </span>
                  </label>
                ))}
                <button onClick={() => setAdding(true)} className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-ivory-300 p-4 text-sm font-semibold text-ink-soft hover:border-ink/40 hover:text-ink">
                  <Plus className="h-4 w-4" /> Add a new address
                </button>
              </div>
            )}
            {adding && (
              <div>
                {addresses.length === 0 && <p className="mb-4 flex items-center gap-2 text-sm text-ink-soft"><MapPin className="h-4 w-4" /> Where should we deliver your order?</p>}
                <AddressForm
                  submitLabel="Deliver here"
                  onCancel={addresses.length ? () => setAdding(false) : undefined}
                  onSaved={(items) => {
                    const fresh = items.find((a) => !addresses.some((b) => b.id === a.id));
                    setAddresses(items);
                    setAddressId(fresh?.id ?? items[0]?.id ?? null);
                    setAdding(false);
                  }}
                />
              </div>
            )}
          </Step>

          <Step n={2} title="Delivery speed" done>
            <div className={`grid gap-3 sm:grid-cols-2 ${shippingBusy ? 'opacity-60' : ''}`}>
              {cart.shippingOptions.map((o) => (
                <label key={o.method} className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition ${shipping === o.method ? 'border-ink bg-ivory-100/60' : 'border-ivory-200 hover:border-ink/30'}`}>
                  <input type="radio" name="shipping" checked={shipping === o.method} onChange={() => changeShipping(o.method)} disabled={shippingBusy} className="mt-1 h-4 w-4 accent-ink" />
                  <span className="flex-1 text-sm">
                    <span className="flex items-center justify-between font-semibold">
                      <span className="flex items-center gap-2"><Truck className="h-4 w-4 text-ink-muted" /> {o.label}</span>
                      <span>{o.fee ? formatINR(o.fee) : <span className="text-success">Free</span>}</span>
                    </span>
                    <span className="mt-1 block text-ink-muted">{o.description} · {o.days} business days</span>
                  </span>
                </label>
              ))}
            </div>
            {eta && <p className="mt-3 text-sm text-ink-soft">Estimated delivery by <span className="font-semibold text-ink">{formatDate(eta, { weekday: 'short', day: 'numeric', month: 'short' })}</span></p>}
          </Step>

          <Step n={3} title="Payment method" done>
            <div className="space-y-3">
              {PAYMENT_OPTIONS.map(({ value, label, body, icon: Icon }) => (
                <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${payment === value ? 'border-ink bg-ivory-100/60' : 'border-ivory-200 hover:border-ink/30'}`}>
                  <input type="radio" name="payment" checked={payment === value} onChange={() => setPayment(value)} className="h-4 w-4 accent-ink" />
                  <Icon className="h-5 w-5 text-ink-muted" />
                  <span className="text-sm">
                    <span className="block font-semibold">{label}</span>
                    <span className="text-ink-muted">{body}</span>
                  </span>
                </label>
              ))}
            </div>
            <label className="label mt-5" htmlFor="notes">Delivery instructions (optional)</label>
            <textarea id="notes" className="input min-h-20" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Please call before delivery, gift wrap" />
          </Step>
        </div>

        <aside className="h-fit space-y-4 lg:sticky lg:top-36">
          <div className="card space-y-5 p-6">
            <h2 className="text-lg">Order summary</h2>
            <ul className="max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.items.map((i) => (
                <li key={i.id} className="flex gap-3 text-sm">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-ivory-100">
                    {i.product.image && <img src={i.product.image.url} alt="" className="h-full w-full object-cover object-center" />}
                    <span className="absolute -right-0 -top-0 flex h-5 min-w-5 items-center justify-center rounded-bl-lg bg-ink px-1 text-[10px] font-bold text-ivory">{i.quantity}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 font-medium">{i.product.name}</span>
                    <span className="text-xs text-ink-muted">{i.variantName}</span>
                  </span>
                  <span className="font-medium">{formatINR(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <SummaryRows cart={cart} />
            {cart.coupon && !cart.coupon.valid && <Alert>{cart.coupon.message}</Alert>}
            {cart.hasIssues && <Alert>Some items are out of stock. <Link to="/cart" className="underline">Review your bag</Link>.</Alert>}
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary btn-lg w-full" onClick={place} disabled={placing || !selected || adding || cart.hasIssues}>
              {placing ? <Spinner className="h-4 w-4" /> : payment === 'COD' ? `Place order · ${formatINR(cart.totals.total)}` : `Continue to pay ${formatINR(cart.totals.total)}`}
            </button>
            <p className="text-center text-xs text-ink-muted">
              Need to change items or apply a coupon? <Link to="/cart" className="link">Edit bag</Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
