import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, Loader2, Star, X } from 'lucide-react';
import { formatINR } from '@/lib/format';
import { dismissToast, useAppDispatch, useAppSelector } from '@/store';

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-muted" role="status">
      <Spinner className="h-7 w-7 text-gold-500" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

export function Stars({ value, size = 14, className = '' }: { value: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          width={size}
          height={size}
          className={i <= Math.round(value) ? 'fill-gold-500 text-gold-500' : 'fill-ivory-200 text-ivory-300'}
        />
      ))}
    </span>
  );
}

export function RatingBadge({ value, count }: { value: number; count: number }) {
  if (!count) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-soft" aria-label={`Rated ${value.toFixed(1)} out of 5 from ${count} reviews`}>
      <Star className="h-3.5 w-3.5 fill-gold-500 text-gold-500" aria-hidden />
      <span className="font-semibold text-ink">{value.toFixed(1)}</span>
      <span className="text-ink-muted">({count})</span>
    </span>
  );
}

export function Price({ price, mrp, size = 'md' }: { price: number; mrp: number; size?: 'md' | 'lg' }) {
  const off = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={size === 'lg' ? 'font-display text-[28px] font-semibold tracking-tight text-ink' : 'text-[15px] font-semibold tabular-nums text-ink'}>{formatINR(price)}</span>
      {off > 0 && (
        <>
          <span className={`tabular-nums text-ink-muted line-through ${size === 'lg' ? 'text-base' : 'text-xs'}`}>{formatINR(mrp)}</span>
          <span className={`font-semibold text-maroon-700 ${size === 'lg' ? 'text-sm' : 'text-xs'}`}>{off}% off</span>
        </>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center animate-fade-up">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-ivory-200 bg-white text-ink-soft shadow-card [&>svg]:h-7 [&>svg]:w-7">{icon}</div>
      <h2 className="text-display-sm">{title}</h2>
      {body && <p className="mt-2 text-ink-soft">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center" role="alert">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-danger/10 text-danger">
        <AlertTriangle className="h-8 w-8" />
      </div>
      <h2 className="text-display-sm">We hit a snag</h2>
      <p className="mt-2 text-ink-soft">{message}</p>
      {onRetry && (
        <button className="btn-outline mt-6" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const styles = {
    error: 'border-danger/30 bg-danger/5 text-danger',
    success: 'border-success/30 bg-success/5 text-success',
    info: 'border-ivory-300 bg-ivory-100 text-ink-soft',
  }[kind];
  const Icon = kind === 'error' ? AlertTriangle : kind === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${styles}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export function Field({
  label, error, children, hint, htmlFor,
}: { label: string; error?: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
  );
  return (
    <nav className="mt-10 flex items-center justify-center gap-1" aria-label="Pagination">
      <button className="btn-ghost h-10 w-10 p-0" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </button>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center">
          {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-ink-muted">…</span>}
          <button
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`h-10 min-w-10 rounded-lg px-3 text-sm font-semibold transition ${
              p === page ? 'bg-ink text-white' : 'text-ink-soft hover:bg-ivory-100'
            }`}
          >
            {p}
          </button>
        </span>
      ))}
      <button className="btn-ghost h-10 w-10 p-0" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}

export function QuantityStepper({
  value, max, onChange, disabled,
}: { value: number; max: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="inline-flex h-11 items-center rounded-lg border border-ivory-300 bg-white">
      <button
        type="button"
        className="h-11 w-10 rounded-lg text-lg text-ink-soft transition hover:text-ink disabled:opacity-30"
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= 1}
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{value}</span>
      <button
        type="button"
        className="h-11 w-10 rounded-lg text-lg text-ink-soft transition hover:text-ink disabled:opacity-30"
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="mb-4 flex flex-wrap items-center gap-1 text-xs text-ink-muted" aria-label="Breadcrumb">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3 w-3" />}
          {it.to ? <Link to={it.to} className="transition hover:text-ink">{it.label}</Link> : <span className="text-ink-soft">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-ink/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg animate-slide-up rounded-t-3xl bg-white p-6 shadow-pop sm:animate-fade-up sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl">{title}</h2>
          <button className="btn-ghost h-9 w-9 p-0" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const toasts = useAppSelector((s) => s.toasts);
  const dispatch = useAppDispatch();
  useEffect(() => {
    const timers = toasts.map((t) => setTimeout(() => dispatch(dismissToast(t.id)), 4500));
    return () => timers.forEach(clearTimeout);
  }, [toasts, dispatch]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:right-6 lg:items-end" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex w-full max-w-sm animate-fade-up items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-lift ${
            t.kind === 'error' ? 'bg-danger text-white' : 'bg-ink text-white'
          }`}
        >
          {t.kind === 'error' ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />}
          <span className="flex-1">{t.message}</span>
          {t.action && (
            <Link to={t.action.to} className="font-semibold text-white underline underline-offset-4" onClick={() => dispatch(dismissToast(t.id))}>
              {t.action.label}
            </Link>
          )}
          <button onClick={() => dispatch(dismissToast(t.id))} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="text-display-sm sm:text-display-md">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const styles: Record<string, string> = {
    PENDING: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    CONFIRMED: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
    PROCESSING: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
    SHIPPED: 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200',
    OUT_FOR_DELIVERY: 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200',
    DELIVERED: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    CANCELLED: 'bg-ivory-100 text-ink-soft ring-1 ring-ivory-300',
    PAID: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    FAILED: 'bg-red-50 text-red-800 ring-1 ring-red-200',
    REFUNDED: 'bg-ivory-100 text-ink-soft ring-1 ring-ivory-300',
  };
  return <span className={`chip ${styles[status] ?? 'bg-ivory-100 text-ink-soft'}`}>{label}</span>;
}
