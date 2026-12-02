import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import type { Order } from '@/api/types';
import { formatDateTime, formatINR } from '@/lib/format';

export const PAYMENT_LABEL: Record<string, string> = { COD: 'Cash on Delivery', UPI: 'UPI', CARD: 'Card' };
export const PAYMENT_STATUS_LABEL: Record<string, string> = { PENDING: 'Payment pending', PAID: 'Paid', FAILED: 'Payment failed', REFUNDED: 'Refunded' };

/** A cancelled order that was never paid wasn't "failed" from the shopper's point of view. */
export function paymentStatusLabel(o: { status: string; paymentStatus: string }) {
  if (o.status === 'CANCELLED' && o.paymentStatus === 'FAILED') return 'Not charged';
  return PAYMENT_STATUS_LABEL[o.paymentStatus];
}

export function paymentRowLabel(p: { status: string; failureReason: string | null }) {
  if (p.status === 'FAILED' && p.failureReason === 'Order cancelled') return 'Cancelled';
  return PAYMENT_STATUS_LABEL[p.status].replace('Payment ', '');
}

export function TrackingTimeline({ order }: { order: Order }) {
  const cancelled = order.status === 'CANCELLED';
  const cancelEntry = order.history.find((h) => h.status === 'CANCELLED');
  const notes = new Map(order.history.map((h) => [h.status, h.note]));
  const steps = cancelled ? order.tracking.filter((s) => s.done) : order.tracking;
  return (
    <ol className="relative space-y-0" aria-label="Order tracking">
      {steps.map((s, i) => {
        const last = i === steps.length - 1 && !cancelled;
        return (
          <li key={s.status} className="relative flex gap-4 pb-6 last:pb-0">
            {(!last || cancelled) && (
              <span className={`absolute left-[15px] top-8 h-[calc(100%-24px)] w-0.5 ${s.done && (steps[i + 1]?.done || cancelled) ? 'bg-success' : 'bg-ivory-200'}`} aria-hidden />
            )}
            <span
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                s.done ? 'border-success bg-success text-white' : 'border-ivory-200 bg-white text-ink-muted'
              } ${s.current ? 'ring-4 ring-success/20' : ''}`}
            >
              {s.done ? <Check className="h-4 w-4" /> : <span className="text-xs font-bold">{i + 1}</span>}
            </span>
            <div className="pt-1">
              <p className={`font-semibold ${s.done ? 'text-ink' : 'text-ink-muted'}`}>{s.label}</p>
              {s.at && <p className="text-xs text-ink-muted">{formatDateTime(s.at)}</p>}
              {s.done && notes.get(s.status) && <p className="mt-0.5 text-sm text-ink-soft">{notes.get(s.status)}</p>}
            </div>
          </li>
        );
      })}
      {cancelled && cancelEntry && (
        <li className="relative flex gap-4">
          <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-ivory"><X className="h-4 w-4" /></span>
          <div className="pt-1">
            <p className="font-semibold">Cancelled</p>
            <p className="text-xs text-ink-muted">{formatDateTime(cancelEntry.at)}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{cancelEntry.note}</p>
          </div>
        </li>
      )}
    </ol>
  );
}

export function OrderItems({ order }: { order: Order }) {
  return (
    <ul className="divide-y divide-ivory-200">
      {order.items.map((i) => (
        <li key={i.id} className="flex gap-4 py-3">
          <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ivory-100">
            {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover object-center" />}
          </span>
          <div className="min-w-0 flex-1 text-sm">
            {i.productId ? (
              <Link to={`/product/${i.productId}`} className="font-medium hover:text-ink hover:underline">{i.productName}</Link>
            ) : (
              <p className="font-medium">{i.productName}</p>
            )}
            <p className="text-xs text-ink-muted">{i.variantName} · Qty {i.quantity} · {formatINR(i.unitPrice)} each</p>
          </div>
          <p className="text-sm font-semibold">{formatINR(i.lineTotal)}</p>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotals({ order }: { order: Order }) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd>{formatINR(order.subtotal)}</dd></div>
      {order.discount > 0 && <div className="flex justify-between text-success"><dt>Coupon {order.couponCode}</dt><dd>−{formatINR(order.discount)}</dd></div>}
      <div className="flex justify-between"><dt className="text-ink-soft">{order.shippingMethodLabel}</dt><dd>{order.shippingFee ? formatINR(order.shippingFee) : 'Free'}</dd></div>
      <div className="flex justify-between border-t border-ivory-200 pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
      <p className="text-xs text-ink-muted">Includes {formatINR(order.taxAmount)} GST</p>
    </dl>
  );
}
