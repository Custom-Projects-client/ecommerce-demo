import { useState } from 'react';
import { CreditCard, FlaskConical, Smartphone } from 'lucide-react';
import { orderApi } from '@/api';
import { errorMessage, fieldErrors } from '@/api/client';
import type { Order, PaymentResult } from '@/api/types';
import { formatCardNumber, formatExpiry, formatINR } from '@/lib/format';
import { Alert, Field, Spinner } from './ui';

/** Simulated gateway — no real money moves. See README for the demo success/failure inputs. */
export function PaymentForm({ order, onResult }: { order: Order; onResult: (r: PaymentResult) => void }) {
  const [method, setMethod] = useState<'UPI' | 'CARD'>(order.paymentMethod === 'CARD' ? 'CARD' : 'UPI');
  const [upi, setUpi] = useState('');
  const [card, setCard] = useState({ number: '', expiry: '', cvv: '', name: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message?: string; fields: Record<string, string> }>({ fields: {} });

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError({ fields: {} });
    try {
      const result = method === 'UPI' ? await orderApi.payUpi(order.id, upi.trim()) : await orderApi.payCard(order.id, card);
      onResult(result);
    } catch (err) {
      setError({ message: errorMessage(err), fields: fieldErrors(err) });
    } finally {
      setBusy(false);
    }
  };
  const f = error.fields;

  return (
    <form onSubmit={pay} className="space-y-5">
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Payment method">
        {([['UPI', Smartphone, 'UPI'], ['CARD', CreditCard, 'Credit / Debit card']] as const).map(([m, Icon, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={method === m}
            onClick={() => { setMethod(m); setError({ fields: {} }); }}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition ${
              method === m ? 'border-ink bg-ivory-100/60 text-ink' : 'border-ivory-200 bg-white text-ink-soft'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {error.message && <Alert>{error.message}</Alert>}

      {method === 'UPI' ? (
        <Field label="UPI ID" error={f.upiId} hint="e.g. yourname@okhdfcbank" htmlFor="upi">
          <input id="upi" className={`input ${f.upiId ? 'input-error' : ''}`} value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@bank" autoComplete="off" />
        </Field>
      ) : (
        <div className="space-y-4">
          <Field label="Card number" error={f['card.number']} htmlFor="cc-num">
            <input id="cc-num" className={`input font-mono tracking-wider ${f['card.number'] ? 'input-error' : ''}`} inputMode="numeric" autoComplete="cc-number" value={card.number} onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })} placeholder="1234 5678 9012 3456" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry (MM/YY)" error={f['card.expiry']} htmlFor="cc-exp">
              <input id="cc-exp" className={`input ${f['card.expiry'] ? 'input-error' : ''}`} inputMode="numeric" autoComplete="cc-exp" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })} placeholder="MM/YY" />
            </Field>
            <Field label="CVV" error={f['card.cvv']} htmlFor="cc-cvv">
              <input id="cc-cvv" type="password" className={`input ${f['card.cvv'] ? 'input-error' : ''}`} inputMode="numeric" autoComplete="cc-csc" maxLength={4} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '') })} placeholder="•••" />
            </Field>
          </div>
          <Field label="Name on card" error={f['card.name']} htmlFor="cc-name">
            <input id="cc-name" className={`input ${f['card.name'] ? 'input-error' : ''}`} autoComplete="cc-name" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} />
          </Field>
        </div>
      )}

      <div className="rounded-xl border border-dashed border-ivory-300 bg-ivory-100 p-3 text-xs text-ink-soft">
        <p className="flex items-center gap-1.5 font-semibold text-ink"><FlaskConical className="h-3.5 w-3.5" /> Demo payment — no money is charged</p>
        {method === 'UPI' ? (
          <p className="mt-1">
            Any valid UPI ID succeeds. Use <code className="font-semibold">fail@demo</code> to see a declined payment.{' '}
            <button type="button" className="font-semibold text-ink underline underline-offset-4" onClick={() => setUpi('priya@okaxis')}>Fill success</button> ·{' '}
            <button type="button" className="font-semibold text-ink underline underline-offset-4" onClick={() => setUpi('fail@demo')}>Fill failure</button>
          </p>
        ) : (
          <p className="mt-1">
            Use card <code className="font-semibold">4242 4242 4242 4242</code> to succeed or <code className="font-semibold">4000 0000 0000 0002</code> to be declined, with any future expiry and CVV.{' '}
            <button type="button" className="font-semibold text-ink underline underline-offset-4" onClick={() => setCard({ number: '4242 4242 4242 4242', expiry: '12/30', cvv: '123', name: 'Demo Customer' })}>Fill success</button> ·{' '}
            <button type="button" className="font-semibold text-ink underline underline-offset-4" onClick={() => setCard({ number: '4000 0000 0000 0002', expiry: '12/30', cvv: '123', name: 'Demo Customer' })}>Fill failure</button>
          </p>
        )}
      </div>

      <button className="btn-primary btn-lg w-full" disabled={busy}>
        {busy ? <><Spinner className="h-4 w-4" /> Processing payment…</> : `Pay ${formatINR(order.total)}`}
      </button>
    </form>
  );
}
