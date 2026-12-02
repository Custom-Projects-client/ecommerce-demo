import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Clock, Facebook, Gem, Instagram, Mail, Phone, RotateCcw, ShieldCheck, Truck, Youtube } from 'lucide-react';

/** Demo store: links open the platforms' home pages (there are no real Swarnika accounts). */
const SOCIAL = [
  { label: 'Instagram', href: 'https://www.instagram.com/', icon: Instagram },
  { label: 'Facebook', href: 'https://www.facebook.com/', icon: Facebook },
  { label: 'YouTube', href: 'https://www.youtube.com/', icon: Youtube },
];
import { catalogApi } from '@/api';
import { errorMessage } from '@/api/client';
import type { Category } from '@/api/types';
import { Logo } from './Header';
import { Spinner } from './ui';

export function Newsletter({ dark = false }: { dark?: boolean }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; message?: string }>({ status: 'idle' });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ status: 'loading' });
    try {
      setState({ status: 'done', message: await catalogApi.subscribe(email) });
      setEmail('');
    } catch (err) {
      setState({ status: 'error', message: errorMessage(err) });
    }
  };
  return (
    <form onSubmit={submit} className="w-full max-w-md">
      <div className="flex gap-2">
        <label htmlFor={`nl-${dark ? 'd' : 'l'}`} className="sr-only">Email address</label>
        <input
          id={`nl-${dark ? 'd' : 'l'}`}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          className={`input ${dark ? 'border-white/15 bg-white/5 text-white placeholder:text-white/50 focus:border-white/40 focus:ring-white/10' : ''}`}
        />
        <button className={dark ? 'btn bg-white text-ink hover:bg-white/90' : 'btn-primary'} disabled={state.status === 'loading'}>
          {state.status === 'loading' ? <Spinner className="h-4 w-4" /> : 'Subscribe'}
        </button>
      </div>
      {state.message && (
        <p className={`mt-2 text-sm ${state.status === 'error' ? (dark ? 'text-red-300' : 'text-danger') : dark ? 'text-white/80' : 'text-success'}`} role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}

export const TRUST = [
  { icon: BadgeCheck, title: 'BIS hallmarked', body: 'HUID on every gold piece' },
  { icon: Gem, title: 'Certified diamonds', body: 'IGI-graded stones' },
  { icon: Truck, title: 'Insured delivery', body: 'Free above ₹5,000' },
  { icon: RotateCcw, title: '15-day returns', body: 'Easy, no questions asked' },
  { icon: ShieldCheck, title: 'Lifetime exchange', body: 'At the prevailing gold rate' },
];

export function TrustStrip() {
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
      {TRUST.map(({ icon: Icon, title, body }) => (
        <li key={title} className="flex items-start gap-3">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-ink" strokeWidth={1.5} />
          <span>
            <span className="block text-sm font-semibold">{title}</span>
            <span className="text-[13px] text-ink-muted">{body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Footer({ categories }: { categories: Category[] }) {
  const col = 'mb-5 font-sans text-[12px] font-semibold uppercase tracking-[0.16em] text-white/50';
  const item = 'text-[14px] text-white/75 transition hover:text-white';
  return (
    <footer className="mt-24 bg-[#0E0B0A] text-white lg:mt-36">
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[1.3fr_2fr] lg:py-20">
        <div className="max-w-sm">
          <Logo light />
          <p className="mt-5 text-[14px] leading-6 text-white/60">
            Hallmarked gold, certified diamonds and sterling silver, made by karigars across India.
          </p>
          <dl className="mt-8 space-y-3 text-[14px]">
            <div className="flex items-center gap-3"><Phone className="h-4 w-4 text-white/45" strokeWidth={1.75} /><dt className="sr-only">Phone</dt><dd><a href="tel:18000000000" className="text-white transition hover:underline">1800-000-0000</a> <span className="text-white/45">· toll free</span></dd></div>
            <div className="flex items-center gap-3"><Mail className="h-4 w-4 text-white/45" strokeWidth={1.75} /><dt className="sr-only">Email</dt><dd><a href="mailto:care@swarnika.example" className="text-white transition hover:underline">care@swarnika.example</a></dd></div>
            <div className="flex items-center gap-3"><Clock className="h-4 w-4 text-white/45" strokeWidth={1.75} /><dt className="sr-only">Hours</dt><dd className="text-white/75">Mon–Sat, 10 AM – 7 PM IST</dd></div>
          </dl>
          <ul className="mt-8 flex gap-2" aria-label="Social media">
            {SOCIAL.map(({ label, href, icon: Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in a new tab)`} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-white/75 transition hover:border-white hover:bg-white hover:text-ink">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          <div>
            <h3 className={col}>Shop</h3>
            <ul className="space-y-2.5">
              {categories.slice(0, 6).map((c) => (
                <li key={c.slug}><Link to={`/category/${c.slug}`} className={item}>{c.name}</Link></li>
              ))}
              <li><Link to="/categories" className={item}>All categories</Link></li>
            </ul>
          </div>
          <div>
            <h3 className={col}>Customer care</h3>
            <ul className="space-y-2.5">
              <li><Link to="/account/orders" className={item}>Your orders</Link></li>
              <li><Link to="/track-order" className={item}>Track an order</Link></li>
              <li><Link to="/contact" className={item}>Contact us</Link></li>
              <li><Link to="/terms" className={item}>Shipping &amp; returns</Link></li>
            </ul>
          </div>
          <div>
            <h3 className={col}>Company</h3>
            <ul className="space-y-2.5">
              <li><Link to="/about" className={item}>Our story</Link></li>
              <li><Link to="/privacy-policy" className={item}>Privacy policy</Link></li>
              <li><Link to="/terms" className={item}>Terms of service</Link></li>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-4 py-7 text-[12px] text-white/50 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Swarnika. A demonstration store — products, orders and payments are simulated.</p>
          <ul className="flex flex-wrap items-center gap-2" aria-label="Payment methods accepted">
            <li className="mr-1">We accept</li>
            {['UPI', 'Visa', 'Mastercard', 'RuPay', 'Cash on Delivery'].map((m) => (
              <li key={m} className="rounded-md border border-white/15 px-2 py-0.5 text-[11px] font-semibold text-white/70">{m}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
