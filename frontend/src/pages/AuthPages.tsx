import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Eye, EyeOff, KeyRound } from 'lucide-react';
import { authApi } from '@/api';
import { errorMessage, fieldErrors } from '@/api/client';
import { Alert, Field, Spinner } from '@/components/ui';
import { useDocumentTitle } from '@/lib/hooks';
import { mediaUrl } from '@/lib/media';
import { afterLogin, pushToast, setUser, useAppDispatch } from '@/store';

function AuthShell({ title, subtitle, children, aside }: { title: string; subtitle: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="container-page grid min-h-[70vh] items-center gap-10 py-12 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md animate-fade-up">
        <h1 className="text-display-sm sm:text-display-md">{title}</h1>
        <p className="mt-2 text-ink-soft">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </div>
      <div className="relative hidden h-full min-h-[560px] overflow-hidden rounded-2xl bg-ivory-100 lg:block">
        <img src={mediaUrl('/media/banner/diamonds.svg')} alt="" className="banner-image absolute inset-0" />
        <div className="absolute inset-x-6 bottom-6 rounded-xl bg-white/90 p-6 shadow-lift backdrop-blur">
          {aside ?? (
            <>
              <p className="text-sm font-semibold">With a Swarnika account</p>
              <ul className="mt-3 space-y-2 text-sm text-ink-soft">
                {['Your bag and wishlist, saved across devices', 'Live tracking from packing to doorstep', 'Early access to new collections'].map((t) => (
                  <li key={t} className="flex items-center gap-2.5"><Check className="h-4 w-4 text-success" strokeWidth={2.5} /> {t}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PasswordInput({ id, value, onChange, error, autoComplete }: { id: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        className={`input pr-11 ${error ? 'input-error' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
      />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function useAuthRedirect() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state ?? {}) as { from?: string; message?: string };
  const from = state.from && !state.from.startsWith('/login') && !state.from.startsWith('/register') ? state.from : '/';
  return { from, message: state.message, go: () => navigate(from, { replace: true }) };
}

export function LoginPage() {
  useDocumentTitle('Log in');
  const dispatch = useAppDispatch();
  const { from, message, go } = useAuthRedirect();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await authApi.login(identifier, password);
      dispatch(setUser(user));
      await dispatch(afterLogin());
      dispatch(pushToast({ kind: 'success', message: `Welcome back, ${user.firstName}!` }));
      go();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in with your email or mobile number.">
      <form onSubmit={submit} className="space-y-4">
        {message && !error && <Alert kind="info">{message}</Alert>}
        {error && <Alert>{error}</Alert>}
        <Field label="Email or mobile number" htmlFor="identifier">
          <input id="identifier" className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required autoFocus />
        </Field>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link to="/forgot-password" className="mb-1.5 text-xs font-medium text-ink underline underline-offset-4">Forgot password?</Link>
          </div>
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Log in'}</button>
        <div className="rounded-xl border border-dashed border-ivory-300 bg-ivory-100 p-3 text-xs text-ink-soft">
          <p className="font-semibold text-ink">Demo account</p>
          <p>priya.sharma@example.com · Swarnika@123</p>
          <button
            type="button"
            className="mt-1 inline-flex min-h-10 items-center font-semibold text-ink underline underline-offset-4"
            onClick={() => {
              setIdentifier('priya.sharma@example.com');
              setPassword('Swarnika@123');
            }}
          >
            Fill in demo login
          </button>
        </div>
        <p className="text-center text-sm text-ink-soft">
          New to Swarnika? <Link to="/register" state={{ from }} className="link">Create an account</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  useDocumentTitle('Create account');
  const dispatch = useAppDispatch();
  const { from, go } = useAuthRedirect();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message?: string; fields: Record<string, string> }>({ fields: {} });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError({ fields: {} });
    try {
      const user = await authApi.register(form);
      dispatch(setUser(user));
      await dispatch(afterLogin());
      dispatch(pushToast({ kind: 'success', message: `Welcome to Swarnika, ${user.firstName}!` }));
      go();
    } catch (err) {
      setError({ message: errorMessage(err), fields: fieldErrors(err) });
    } finally {
      setBusy(false);
    }
  };
  const f = error.fields;

  return (
    <AuthShell title="Create your account" subtitle="Save your bag, wishlist and addresses, and track orders.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error.message && <Alert>{error.message}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={f.firstName} htmlFor="firstName">
            <input id="firstName" className={`input ${f.firstName ? 'input-error' : ''}`} value={form.firstName} onChange={set('firstName')} autoComplete="given-name" required />
          </Field>
          <Field label="Last name" error={f.lastName} htmlFor="lastName">
            <input id="lastName" className={`input ${f.lastName ? 'input-error' : ''}`} value={form.lastName} onChange={set('lastName')} autoComplete="family-name" required />
          </Field>
        </div>
        <Field label="Email" error={f.email} htmlFor="email">
          <input id="email" type="email" className={`input ${f.email ? 'input-error' : ''}`} value={form.email} onChange={set('email')} autoComplete="email" required />
        </Field>
        <Field label="Mobile number" error={f.phone} hint="10-digit Indian mobile number" htmlFor="phone">
          <div className="flex">
            <span className="flex items-center rounded-l-xl border border-r-0 border-ivory-200 bg-ivory-100 px-3 text-sm text-ink-soft">+91</span>
            <input id="phone" inputMode="numeric" className={`input rounded-l-none ${f.phone ? 'input-error' : ''}`} value={form.phone} onChange={set('phone')} autoComplete="tel-national" maxLength={10} required />
          </div>
        </Field>
        <Field label="Password" error={f.password} hint="At least 8 characters, with a letter and a number" htmlFor="password">
          <PasswordInput id="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} error={f.password} autoComplete="new-password" />
        </Field>
        <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Create account'}</button>
        <p className="text-center text-xs text-ink-muted">
          By creating an account you agree to our <Link to="/terms" className="link">Terms</Link> and <Link to="/privacy-policy" className="link">Privacy Policy</Link>.
        </p>
        <p className="text-center text-sm text-ink-soft">
          Already have an account? <Link to="/login" state={{ from }} className="link">Log in</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ message: string; demoResetToken: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult(await authApi.forgotPassword(email));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell title="Reset your password" subtitle="Enter the email on your account and we'll send you a reset link.">
      {result ? (
        <div className="space-y-4">
          <Alert kind="success">{result.message}</Alert>
          {result.demoResetToken && (
            <div className="rounded-xl border border-dashed border-ivory-300 bg-ivory-100 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-ink"><KeyRound className="h-4 w-4" /> Demo mode</p>
              <p className="mt-1 text-ink-soft">In a live store this link would be emailed to you. For the demo, use it directly:</p>
              <Link to={`/reset-password?token=${result.demoResetToken}`} className="btn-primary mt-3">Open reset link</Link>
            </div>
          )}
          <Link to="/login" className="link inline-block text-sm">Back to log in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label="Email" htmlFor="email">
            <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Send reset link'}</button>
          <Link to="/login" className="link inline-block text-sm">Back to log in</Link>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  useDocumentTitle('Choose a new password');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setError('The two passwords do not match');
    setBusy(true);
    setError(null);
    try {
      const { message } = await authApi.resetPassword(token, password);
      dispatch(pushToast({ kind: 'success', message }));
      navigate('/login', { replace: true });
    } catch (err) {
      setError(fieldErrors(err).password ?? errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell title="Choose a new password" subtitle="Use at least 8 characters, including a letter and a number.">
      {!token ? (
        <Alert>This reset link is missing its token. <Link to="/forgot-password" className="link">Request a new link</Link>.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label="New password" htmlFor="np"><PasswordInput id="np" value={password} onChange={setPassword} autoComplete="new-password" /></Field>
          <Field label="Confirm new password" htmlFor="cp"><PasswordInput id="cp" value={confirm} onChange={setConfirm} autoComplete="new-password" /></Field>
          <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Update password'}</button>
        </form>
      )}
    </AuthShell>
  );
}
