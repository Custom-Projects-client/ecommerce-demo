import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, Clock, Copy, PackageSearch, ShoppingBag, XCircle } from 'lucide-react';
import { orderApi } from '@/api';
import { errorMessage } from '@/api/client';
import type { OrderStatus, PaymentResult } from '@/api/types';
import { AddressText } from '@/components/AddressForm';
import { OrderItems, OrderTotals, PAYMENT_LABEL, paymentRowLabel, paymentStatusLabel, TrackingTimeline } from '@/components/OrderParts';
import { PaymentForm } from '@/components/PaymentForm';
import { Alert, Breadcrumbs, EmptyState, ErrorState, Field, Modal, PageLoader, Pagination, Spinner, StatusBadge } from '@/components/ui';
import { formatDate, formatDateTime, formatINR, plural } from '@/lib/format';
import { useAsync, useDocumentTitle } from '@/lib/hooks';
import { pushToast, useAppDispatch } from '@/store';
import { AccountShell } from './AccountPages';

function CopyOrderNumber({ value }: { value: string }) {
  const dispatch = useAppDispatch();
  return (
    <button
      className="inline-flex items-center gap-1.5 rounded-lg bg-ivory-100 px-2 py-1 font-mono text-sm font-semibold hover:bg-ivory-200"
      onClick={() => navigator.clipboard?.writeText(value).then(() => dispatch(pushToast({ kind: 'info', message: 'Order number copied' })))}
      aria-label={`Copy order number ${value}`}
    >
      {value} <Copy className="h-3.5 w-3.5 text-ink-muted" />
    </button>
  );
}

/** Shown right after checkout. Online-payment orders take payment here; COD orders are confirmed. */
export function OrderConfirmationPage() {
  const { id = '' } = useParams();
  const { data, error, loading, reload, setData } = useAsync(() => orderApi.get(id), [id]);
  const [lastResult, setLastResult] = useState<PaymentResult | null>(null);
  useDocumentTitle(data?.canPay ? 'Complete payment' : 'Order confirmed');

  if (loading && !data) return <PageLoader label="Loading your order" />;
  if (error || !data) return <ErrorState message={error ?? 'Order not found'} onRetry={reload} />;
  const order = data;

  const onResult = (r: PaymentResult) => {
    setLastResult(r);
    setData(r.order);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (order.canPay) {
    return (
      <div className="container-page max-w-3xl py-10">
        <div className="card p-6 sm:p-8">
          <p className="eyebrow">Step 2 of 2</p>
          <h1 className="mt-1 text-4xl">Complete your payment</h1>
          <p className="mt-2 text-ink-soft">
            Order <CopyOrderNumber value={order.orderNumber} /> is reserved for you. Pay {formatINR(order.total)} to confirm it.
          </p>
          {lastResult && !lastResult.success && (
            <div className="mt-5">
              <Alert>
                <span className="font-semibold">Payment failed.</span> {lastResult.payment.failureReason} Your items are still reserved — try again or use a different method.
              </Alert>
            </div>
          )}
          <div className="mt-6 grid gap-8 md:grid-cols-[1fr_260px]">
            <PaymentForm order={order} onResult={onResult} />
            <div className="rounded-2xl bg-ivory-100 p-4">
              <p className="mb-2 text-sm font-semibold">{plural(order.items.reduce((s, i) => s + i.quantity, 0), 'item')}</p>
              <OrderTotals order={order} />
            </div>
          </div>
          <p className="mt-6 text-center text-xs text-ink-muted">
            Changed your mind? You can cancel this order from <Link to={`/account/orders/${order.id}`} className="link">order details</Link>.
          </p>
        </div>
      </div>
    );
  }

  const cancelled = order.status === 'CANCELLED';
  return (
    <div className="container-page max-w-3xl py-10">
      <div className="card overflow-hidden">
        <div className="border-b border-ivory-200 px-6 py-10 text-center sm:px-10">
          {cancelled ? (
            <XCircle className="mx-auto h-12 w-12 text-ink-muted" strokeWidth={1.5} />
          ) : (
            <span className="mx-auto flex h-14 w-14 animate-fade-up items-center justify-center rounded-full bg-success text-white"><Check className="h-7 w-7" strokeWidth={2.5} /></span>
          )}
          <h1 className="mt-5 text-display-sm">{cancelled ? 'Order cancelled' : 'Thank you for your order'}</h1>
          <p className="mt-2 text-ink-soft">
            {cancelled
              ? 'This order has been cancelled.'
              : order.paymentMethod === 'COD'
                ? `Please keep ${formatINR(order.total)} ready when your order arrives.`
                : `We've received your payment of ${formatINR(order.total)}.`}
          </p>
          <p className="mt-5 text-xs uppercase tracking-[0.16em] text-ink-muted">Order number</p>
          <p className="font-mono text-xl font-semibold tracking-wide">{order.orderNumber}</p>
        </div>
        <div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
          <div>
            <h2 className="mb-2 text-base">Delivering to</h2>
            <AddressText a={order.shippingAddress} />
          </div>
          <div className="space-y-2 text-sm">
            <h2 className="mb-2 text-base">Details</h2>
            <p><span className="text-ink-muted">Estimated delivery:</span> <span className="font-semibold">{formatDate(order.estimatedDelivery, { weekday: 'short', day: 'numeric', month: 'short' })}</span></p>
            <p><span className="text-ink-muted">Payment:</span> {PAYMENT_LABEL[order.paymentMethod]} · <StatusBadge status={order.paymentStatus} label={paymentStatusLabel(order)} /></p>
            {order.payments.filter((p) => p.status === 'PAID').map((p) => (
              <p key={p.id} className="text-xs text-ink-muted">{p.instrument} · Ref {p.transactionRef}</p>
            ))}
          </div>
          <div className="sm:col-span-2">
            <OrderItems order={order} />
            <div className="mt-4 border-t border-ivory-200 pt-4"><OrderTotals order={order} /></div>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-3 border-t border-ivory-200 p-6">
          <Link to={`/account/orders/${order.id}`} className="btn-primary">Track this order</Link>
          <Link to="/products" className="btn-outline">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}

const STATUS_FILTERS: { value?: OrderStatus; label: string }[] = [
  { label: 'All' },
  { value: 'PENDING', label: 'Awaiting payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export function MyOrdersPage() {
  useDocumentTitle('My orders');
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') ?? 1);
  const status = (params.get('status') as OrderStatus | null) ?? undefined;
  const { data, error, loading, reload } = useAsync(() => orderApi.list(page, status), [page, status]);

  return (
    <AccountShell title="My orders">
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.label}
            onClick={() => setParams(f.value ? { status: f.value } : {})}
            className={`h-10 shrink-0 rounded-full border px-4 text-[13px] font-medium transition ${status === f.value ? 'border-ink bg-ink text-white' : 'border-ivory-300 bg-white text-ink-soft hover:border-ink/40 hover:text-ink'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {loading && !data ? (
        <PageLoader label="Loading orders" />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={<ShoppingBag className="h-9 w-9" />}
          title={status ? 'No orders here' : 'No orders yet'}
          body={status ? 'Try a different filter.' : 'When you place an order, it will appear here with live tracking.'}
          action={<Link to="/products" className="btn-primary">Start shopping</Link>}
        />
      ) : (
        <>
          <ul className={`space-y-4 ${loading ? 'opacity-60' : ''}`}>
            {data.items.map((o) => (
              <li key={o.id}>
                <Link to={`/account/orders/${o.id}`} className="card block p-5 transition hover:shadow-lift">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-semibold">{o.orderNumber}</p>
                      <p className="text-xs text-ink-muted">Placed {formatDate(o.placedAt)} · {plural(o.itemCount, 'item')} · {PAYMENT_LABEL[o.paymentMethod]}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {o.status === 'PENDING' && o.paymentStatus !== 'PAID' && <StatusBadge status="FAILED" label="Payment needed" />}
                      <StatusBadge status={o.status} label={o.statusLabel} />
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="flex -space-x-3">
                      {o.previewItems.map((p, i) => (
                        <img key={i} src={p.imageUrl} alt={p.productName} className="h-14 w-14 rounded-xl border border-white object-cover object-center" />
                      ))}
                    </div>
                    <p className="line-clamp-1 flex-1 text-sm text-ink-soft">{o.previewItems.map((p) => p.productName).join(', ')}</p>
                    <p className="font-semibold">{formatINR(o.total)}</p>
                  </div>
                  <p className="mt-3 text-xs text-ink-muted">
                    {o.status === 'DELIVERED' && o.deliveredAt
                      ? `Delivered on ${formatDate(o.deliveredAt)}`
                      : o.status === 'CANCELLED'
                        ? 'This order was cancelled'
                        : `Expected by ${formatDate(o.estimatedDelivery, { day: 'numeric', month: 'short' })}`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={(p) => setParams({ ...(status ? { status } : {}), page: String(p) })} />
        </>
      )}
    </AccountShell>
  );
}

const FINAL: OrderStatus[] = ['DELIVERED', 'CANCELLED'];

export function OrderDetailsPage() {
  const { id = '' } = useParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { data: order, error, loading, reload, setData } = useAsync(() => orderApi.get(id), [id]);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useDocumentTitle(order ? `Order ${order.orderNumber}` : 'Order');

  // Keep tracking live while the order is moving (the demo advances orders automatically).
  useEffect(() => {
    if (!order || FINAL.includes(order.status)) return;
    const t = setInterval(() => orderApi.get(order.id).then(setData).catch(() => {}), 20_000);
    return () => clearInterval(t);
  }, [order, setData]);

  if (loading && !order) return <PageLoader label="Loading order" />;
  if (error || !order) return <ErrorState message={error ?? 'Order not found'} onRetry={reload} />;

  const cancel = async () => {
    setBusy(true);
    try {
      const updated = await orderApi.cancel(order.id, reason.trim() || undefined);
      setData(updated);
      setCancelOpen(false);
      dispatch(pushToast({ kind: 'success', message: `Order ${order.orderNumber} cancelled` }));
    } catch (err) {
      dispatch(pushToast({ kind: 'error', message: errorMessage(err) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountShell title="Order details">
      <Breadcrumbs items={[{ label: 'My orders', to: '/account/orders' }, { label: order.orderNumber }]} />
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <CopyOrderNumber value={order.orderNumber} />
          <p className="mt-1 text-sm text-ink-muted">Placed on {formatDateTime(order.placedAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.status} label={order.statusLabel} />
          <StatusBadge status={order.paymentStatus} label={paymentStatusLabel(order)} />
        </div>
      </div>

      {order.canPay && (
        <div className="mb-5">
          <Alert kind="info">
            <span className="font-semibold">Payment pending.</span> Complete payment to confirm this order.{' '}
            <button className="link" onClick={() => navigate(`/checkout/order/${order.id}`)}>Pay {formatINR(order.total)} now</button>
          </Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div className="space-y-5">
          <section className="card p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg">Tracking</h2>
              {!FINAL.includes(order.status) && (
                <p className="flex items-center gap-1.5 text-sm text-ink-soft">
                  <Clock className="h-4 w-4 text-ink-muted" /> Expected by <span className="font-semibold text-ink">{formatDate(order.estimatedDelivery, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                </p>
              )}
            </div>
            <TrackingTimeline order={order} />
          </section>
          <section className="card p-6">
            <h2 className="mb-2 text-lg">Items</h2>
            <OrderItems order={order} />
          </section>
        </div>
        <div className="space-y-5">
          <section className="card p-6">
            <h2 className="mb-3 text-base">Payment summary</h2>
            <OrderTotals order={order} />
            <div className="mt-4 space-y-2 border-t border-ivory-200 pt-4">
              {order.payments.map((p) => (
                <div key={p.id} className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <p className="font-medium text-ink">{p.instrument ?? PAYMENT_LABEL[p.method]}</p>
                    <p className="text-ink-muted">{formatDateTime(p.createdAt)} · {p.transactionRef}</p>
                    {p.failureReason && p.failureReason !== 'Order cancelled' && <p className="text-danger">{p.failureReason}</p>}
                  </div>
                  <StatusBadge status={p.status} label={paymentRowLabel(p)} />
                </div>
              ))}
            </div>
          </section>
          <section className="card p-6">
            <h2 className="mb-3 text-base">Delivery address</h2>
            <AddressText a={order.shippingAddress} />
            {order.notes && <p className="mt-3 rounded-lg bg-ivory-100 p-2 text-xs text-ink-soft">Note: {order.notes}</p>}
          </section>
          {order.canCancel && (
            <button className="btn-outline w-full border-danger/30 text-danger hover:border-danger hover:bg-danger/5" onClick={() => setCancelOpen(true)}>
              Cancel order
            </button>
          )}
          <Link to="/contact" className="btn-ghost w-full">Need help with this order?</Link>
        </div>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?">
        <p className="text-sm text-ink-soft">
          {order.paymentStatus === 'PAID'
            ? `Your payment of ${formatINR(order.total)} will be refunded to the original payment method within 5–7 business days.`
            : 'Your items will be released and no payment will be collected.'}
        </p>
        <Field label="Reason (optional)" htmlFor="reason">
          <select id="reason" className="input mt-1" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Select a reason</option>
            {['Ordered by mistake', 'Found a better price', 'Delivery is too slow', 'Want to change size or purity', 'Other'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <div className="mt-5 flex gap-2">
          <button className="btn-primary flex-1 bg-danger hover:bg-danger/90" onClick={cancel} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Yes, cancel order'}</button>
          <button className="btn-outline flex-1" onClick={() => setCancelOpen(false)}>Keep order</button>
        </div>
      </Modal>
    </AccountShell>
  );
}

export function TrackOrderPage() {
  useDocumentTitle('Track your order');
  const navigate = useNavigate();
  const location = useLocation();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const order = await orderApi.get(value.trim());
      navigate(`/account/orders/${order.id}`);
    } catch (err) {
      setError(errorMessage(err).includes('not found') ? 'We could not find that order on your account. Check the number and try again.' : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="container-page max-w-xl py-14">
      <div className="card p-8 text-center">
        <PackageSearch className="mx-auto h-12 w-12 text-ink" />
        <h1 className="mt-4 text-4xl">Track your order</h1>
        <p className="mt-2 text-ink-soft">Enter the order number from your confirmation, e.g. SWN-261202-AB12C.</p>
        <form onSubmit={submit} className="mt-6 space-y-3 text-left">
          {error && <Alert>{error}</Alert>}
          <input className="input font-mono uppercase" value={value} onChange={(e) => setValue(e.target.value)} placeholder="SWN-XXXXXX-XXXXX" required aria-label="Order number" />
          <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Track order'}</button>
        </form>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
          <AlertCircle className="h-3.5 w-3.5" /> You can track orders placed from your account.{' '}
          <Link to="/account/orders" state={{ from: location.pathname }} className="link">See all my orders</Link>
        </p>
      </div>
    </div>
  );
}
