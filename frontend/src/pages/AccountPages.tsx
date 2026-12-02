import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Heart, MapPin, Package, Pencil, Plus, Star, Trash2, User } from 'lucide-react';
import { customerApi } from '@/api';
import { errorMessage, fieldErrors } from '@/api/client';
import type { Address } from '@/api/types';
import { AddressForm, AddressText } from '@/components/AddressForm';
import { Alert, Field, Modal, PageLoader, Spinner } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { useAsync, useDocumentTitle } from '@/lib/hooks';
import { pushToast, setUser, useAppDispatch, useAppSelector } from '@/store';

export function AccountShell({ title, children }: { title: string; children: ReactNode }) {
  const user = useAppSelector((s) => s.auth.user);
  const links = [
    { to: '/account', label: 'Profile', icon: User, end: true },
    { to: '/account/orders', label: 'My orders', icon: Package },
    { to: '/account/addresses', label: 'Addresses', icon: MapPin },
    { to: '/wishlist', label: 'Wishlist', icon: Heart },
  ];
  return (
    <div className="container-page py-8">
      <p className="text-sm text-ink-muted">Hello, {user?.firstName}</p>
      <h1 className="mb-6 text-display-sm sm:text-display-md">{title}</h1>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_1fr] [&>*]:min-w-0">
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none lg:mx-0 lg:flex-col lg:px-0" aria-label="Account">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-ink text-white' : 'text-ink-soft hover:bg-ivory-100 hover:text-ink'
                }`
              }
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

function ProfileForm() {
  const user = useAppSelector((s) => s.auth.user)!;
  const dispatch = useAppDispatch();
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, phone: user.phone, dateOfBirth: user.dateOfBirth ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message?: string; fields: Record<string, string> }>({ fields: {} });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError({ fields: {} });
    try {
      const updated = await customerApi.updateProfile({ ...form, dateOfBirth: form.dateOfBirth || null });
      dispatch(setUser(updated));
      dispatch(pushToast({ kind: 'success', message: 'Profile updated' }));
    } catch (err) {
      setError({ message: errorMessage(err), fields: fieldErrors(err) });
    } finally {
      setBusy(false);
    }
  };
  const f = error.fields;
  return (
    <form onSubmit={submit} className="card space-y-4 p-6" noValidate>
      <h2 className="text-lg">Personal details</h2>
      {error.message && !Object.keys(f).length && <Alert>{error.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" error={f.firstName} htmlFor="pf-first">
          <input id="pf-first" className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
        </Field>
        <Field label="Last name" error={f.lastName} htmlFor="pf-last">
          <input id="pf-last" className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
        </Field>
        <Field label="Mobile number" error={f.phone} htmlFor="pf-phone">
          <input id="pf-phone" className="input" inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="Date of birth (optional)" error={f.dateOfBirth} hint="We'll send you a birthday surprise" htmlFor="pf-dob">
          <input id="pf-dob" type="date" className="input" value={form.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
        </Field>
      </div>
      <Field label="Email" hint="Email can't be changed in the demo" htmlFor="pf-email">
        <input id="pf-email" className="input bg-ivory-100" value={user.email} disabled />
      </Field>
      <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Save changes'}</button>
    </form>
  );
}

function PasswordForm() {
  const dispatch = useAppDispatch();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const message = await customerApi.changePassword(current, next);
      dispatch(pushToast({ kind: 'success', message }));
      setCurrent('');
      setNext('');
    } catch (err) {
      setError(fieldErrors(err).newPassword ?? errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <h2 className="text-lg">Change password</h2>
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Current password" htmlFor="cpw"><input id="cpw" type="password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required /></Field>
        <Field label="New password" hint="8+ characters with a letter and a number" htmlFor="npw"><input id="npw" type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required /></Field>
      </div>
      <button className="btn-outline" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Update password'}</button>
    </form>
  );
}

export function ProfilePage() {
  useDocumentTitle('My profile');
  const { data } = useAsync(() => customerApi.profile(), []);
  const user = useAppSelector((s) => s.auth.user)!;
  return (
    <AccountShell title="My profile">
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { to: '/account/orders', label: 'Orders', value: data?.stats.orderCount, icon: Package },
            { to: '/wishlist', label: 'Wishlist', value: data?.stats.wishlistCount, icon: Heart },
            { to: '/account/addresses', label: 'Addresses', value: data?.stats.addressCount, icon: MapPin },
          ].map(({ to, label, value, icon: Icon }) => (
            <Link key={to} to={to} className="card flex items-center gap-4 p-5 transition hover:shadow-lift">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ivory-100 text-ink"><Icon className="h-5 w-5" /></span>
              <span>
                <span className="block font-display text-2xl font-semibold">{value ?? '–'}</span>
                <span className="text-sm text-ink-muted">{label}</span>
              </span>
            </Link>
          ))}
        </div>
        <p className="text-sm text-ink-muted">Member since {formatDate(user.createdAt, { month: 'long', year: 'numeric' })}</p>
        <ProfileForm />
        <PasswordForm />
      </div>
    </AccountShell>
  );
}

export function AddressesPage() {
  useDocumentTitle('Addresses');
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    customerApi.addresses().then((r) => setItems(r.items));
  }, []);

  const act = async (id: string, fn: () => Promise<Address[]>, msg: string) => {
    setBusy(id);
    try {
      setItems(await fn());
      dispatch(pushToast({ kind: 'success', message: msg }));
    } catch (err) {
      dispatch(pushToast({ kind: 'error', message: errorMessage(err) }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AccountShell title="Addresses">
      {!items ? (
        <PageLoader />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <button onClick={() => setEditing('new')} className="flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ivory-300 text-ink-soft transition hover:border-ink/40 hover:text-ink">
            <Plus className="h-6 w-6" /> <span className="font-semibold">Add a new address</span>
          </button>
          {items.map((a) => (
            <div key={a.id} className={`card relative p-5 ${busy === a.id ? 'opacity-60' : ''}`}>
              <div className="mb-2 flex items-center gap-2">
                <span className="chip bg-ivory-100 text-ink-soft">{a.type}</span>
                {a.isDefault && <span className="chip bg-gold-100 text-ink"><Star className="h-3 w-3 fill-current" /> Default</span>}
              </div>
              <AddressText a={a} />
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-ghost h-10 px-3 text-xs" onClick={() => setEditing(a)}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                {!a.isDefault && (
                  <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => act(a.id, () => customerApi.setDefaultAddress(a.id), 'Default address updated')}>Set as default</button>
                )}
                <button className="btn-ghost h-10 px-3 text-xs text-danger" onClick={() => act(a.id, () => customerApi.deleteAddress(a.id), 'Address removed')}>
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add address' : 'Edit address'}>
        {editing !== null && (
          <div className="max-h-[70vh] overflow-y-auto pr-1">
            <AddressForm
              initial={editing === 'new' ? null : editing}
              onCancel={() => setEditing(null)}
              onSaved={(next) => {
                setItems(next);
                setEditing(null);
                dispatch(pushToast({ kind: 'success', message: 'Address saved' }));
              }}
            />
          </div>
        )}
      </Modal>
    </AccountShell>
  );
}
