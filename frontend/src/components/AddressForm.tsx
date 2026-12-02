import { useEffect, useState } from 'react';
import { customerApi } from '@/api';
import { errorMessage, fieldErrors } from '@/api/client';
import type { Address, AddressInput } from '@/api/types';
import { Alert, Field, Spinner } from './ui';

const EMPTY: AddressInput = { fullName: '', phone: '', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', type: 'HOME', isDefault: false };

let statesCache: string[] | null = null;

export function AddressForm({
  initial, onSaved, onCancel, submitLabel = 'Save address',
}: { initial?: Address | null; onSaved: (items: Address[]) => void; onCancel?: () => void; submitLabel?: string }) {
  const [form, setForm] = useState<AddressInput>(
    initial ? { ...initial, line2: initial.line2 ?? '', landmark: initial.landmark ?? '' } : EMPTY,
  );
  const [states, setStates] = useState<string[]>(statesCache ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message?: string; fields: Record<string, string> }>({ fields: {} });

  useEffect(() => {
    if (statesCache) return;
    customerApi.addresses().then((r) => {
      statesCache = r.states;
      setStates(r.states);
    });
  }, []);

  const set = (k: keyof AddressInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: k === 'isDefault' ? (e.target as HTMLInputElement).checked : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError({ fields: {} });
    try {
      onSaved(initial ? await customerApi.updateAddress(initial.id, form) : await customerApi.addAddress(form));
    } catch (err) {
      setError({ message: errorMessage(err), fields: fieldErrors(err) });
    } finally {
      setBusy(false);
    }
  };
  const f = error.fields;
  const input = (k: keyof AddressInput, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input id={`addr-${k}`} className={`input ${f[k] ? 'input-error' : ''}`} value={String(form[k] ?? '')} onChange={set(k)} {...props} />
  );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error.message && Object.keys(f).length === 0 && <Alert>{error.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={f.fullName} htmlFor="addr-fullName">{input('fullName', { autoComplete: 'name' })}</Field>
        <Field label="Mobile number" error={f.phone} htmlFor="addr-phone">{input('phone', { inputMode: 'numeric', maxLength: 10, autoComplete: 'tel-national' })}</Field>
      </div>
      <Field label="Flat, house no., building" error={f.line1} htmlFor="addr-line1">{input('line1', { autoComplete: 'address-line1' })}</Field>
      <Field label="Area, street, locality (optional)" error={f.line2} htmlFor="addr-line2">{input('line2', { autoComplete: 'address-line2' })}</Field>
      <Field label="Landmark (optional)" error={f.landmark} htmlFor="addr-landmark">{input('landmark')}</Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="PIN code" error={f.pincode} htmlFor="addr-pincode">{input('pincode', { inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code' })}</Field>
        <Field label="City" error={f.city} htmlFor="addr-city">{input('city', { autoComplete: 'address-level2' })}</Field>
        <Field label="State" error={f.state} htmlFor="addr-state">
          <select id="addr-state" className={`input ${f.state ? 'input-error' : ''}`} value={form.state} onChange={set('state')}>
            <option value="">Select state</option>
            {states.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex gap-2" role="radiogroup" aria-label="Address type">
          {(['HOME', 'WORK', 'OTHER'] as const).map((t) => (
            <button
              type="button"
              key={t}
              role="radio"
              aria-checked={form.type === t}
              onClick={() => setForm({ ...form, type: t })}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold ${form.type === t ? 'border-ink bg-ink text-white' : 'border-ivory-200 bg-white'}`}
            >
              {t[0] + t.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isDefault} onChange={set('isDefault')} className="h-4 w-4 accent-ink" />
          Make this my default address
        </label>
      </div>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : submitLabel}</button>
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export function AddressText({ a }: { a: Omit<Address, 'id' | 'isDefault'> }) {
  return (
    <address className="not-italic text-sm leading-6 text-ink-soft">
      <span className="font-semibold text-ink">{a.fullName}</span> · {a.phone}
      <br />
      {a.line1}
      {a.line2 && <>, {a.line2}</>}
      {a.landmark && <><br />{a.landmark}</>}
      <br />
      {a.city}, {a.state} – {a.pincode}
    </address>
  );
}
