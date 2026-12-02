import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Hammer, Mail, MapPin, Phone, ShieldCheck, Sparkles } from 'lucide-react';
import { catalogApi } from '@/api';
import { errorMessage, fieldErrors } from '@/api/client';
import { TrustStrip } from '@/components/Footer';
import { Alert, Breadcrumbs, EmptyState, ErrorState, Field, PageLoader, Spinner } from '@/components/ui';
import { useAsync, useDocumentTitle } from '@/lib/hooks';
import { mediaUrl } from '@/lib/media';
import { useAppSelector } from '@/store';

export function CategoriesPage() {
  useDocumentTitle('All categories');
  const { data, error, loading, reload } = useAsync(() => catalogApi.categories(), []);
  const brands = useAsync(() => catalogApi.brands(), []);
  if (loading) return <PageLoader />;
  if (error || !data) return <ErrorState message={error ?? ''} onRetry={reload} />;
  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Categories' }]} />
      <h1 className="text-display-sm sm:text-display-md">Shop by category</h1>
      <p className="mt-2 text-ink-soft">{data.reduce((s, c) => s + c.productCount, 0)} designs across {data.length} categories.</p>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {data.map((c) => (
          <Link key={c.id} to={`/category/${c.slug}`} className="group card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="aspect-square overflow-hidden bg-ivory-100">
              <img src={c.imageUrl} alt="" loading="lazy" className="banner-image transition duration-500 group-hover:scale-[1.04]" />
            </div>
            <div className="p-4">
              <p className="text-[15px] font-semibold group-hover:text-ink hover:underline">{c.name}</p>
              <p className="text-xs text-ink-muted">{c.productCount} designs</p>
              <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{c.description}</p>
            </div>
          </Link>
        ))}
      </div>
      {brands.data && (
        <section className="mt-16">
          <h2 className="mb-6 text-3xl">Our brands</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {brands.data.map((b) => (
              <Link key={b.id} to={`/products?brand=${b.slug}`} className="card flex items-center gap-3 p-4 hover:shadow-lift">
                <img src={b.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover object-center" />
                <span>
                  <span className="block font-semibold">{b.name}</span>
                  <span className="text-xs text-ink-muted">{b.productCount} designs</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function ContactPage() {
  useDocumentTitle('Contact us');
  const user = useAppSelector((s) => s.auth.user);
  const [form, setForm] = useState({
    name: user ? `${user.firstName} ${user.lastName}` : '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    subject: '',
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ message: string; reference: string } | null>(null);
  const [error, setError] = useState<{ message?: string; fields: Record<string, string> }>({ fields: {} });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError({ fields: {} });
    try {
      setDone(await catalogApi.contact(form));
    } catch (err) {
      setError({ message: errorMessage(err), fields: fieldErrors(err) });
    } finally {
      setBusy(false);
    }
  };
  const f = error.fields;
  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact us' }]} />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_380px] [&>*]:min-w-0">
        <div>
          <h1 className="text-display-sm sm:text-display-md">We'd love to hear from you</h1>
          <p className="mt-2 text-ink-soft">Questions about sizing, an order, or a custom design? Our jewellery experts reply within 24 hours.</p>
          {done ? (
            <div className="mt-8 space-y-3">
              <Alert kind="success">{done.message}</Alert>
              <p className="text-sm text-ink-soft">Your reference number is <span className="font-mono font-semibold text-ink">{done.reference}</span>.</p>
              <Link to="/products" className="btn-outline">Continue shopping</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="card mt-8 space-y-4 p-6" noValidate>
              {error.message && !Object.keys(f).length && <Alert>{error.message}</Alert>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name" error={f.name} htmlFor="c-name"><input id="c-name" className="input" value={form.name} onChange={set('name')} /></Field>
                <Field label="Email" error={f.email} htmlFor="c-email"><input id="c-email" type="email" className="input" value={form.email} onChange={set('email')} /></Field>
                <Field label="Mobile (optional)" error={f.phone} htmlFor="c-phone"><input id="c-phone" className="input" inputMode="numeric" maxLength={10} value={form.phone} onChange={set('phone')} /></Field>
                <Field label="Subject" error={f.subject} htmlFor="c-subject">
                  <select id="c-subject" className="input" value={form.subject} onChange={set('subject')}>
                    <option value="">Choose a topic</option>
                    {['Order status', 'Returns & exchange', 'Ring size help', 'Custom design', 'Other'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Message" error={f.message} htmlFor="c-msg"><textarea id="c-msg" className="input min-h-32" value={form.message} onChange={set('message')} /></Field>
              <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Send message'}</button>
            </form>
          )}
        </div>
        <aside className="space-y-4">
          {[
            { icon: Phone, title: 'Call us', body: '1800-000-0000 (toll free, demo)\nMon–Sat, 10 AM – 7 PM' },
            { icon: Mail, title: 'Email', body: 'care@swarnika.example' },
            { icon: MapPin, title: 'Flagship store', body: 'Swarnika House, Linking Road\nBandra West, Mumbai 400050' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="card flex gap-4 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ivory-100 text-ink"><Icon className="h-5 w-5" /></span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="whitespace-pre-line text-sm text-ink-soft">{body}</p>
              </div>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}

export function AboutPage() {
  useDocumentTitle('About us');
  return (
    <div>
      <section className="container-page grid items-center gap-10 pt-10 lg:grid-cols-2 lg:gap-16 lg:pt-14">
        <div>
          <p className="eyebrow">Our story</p>
          <h1 className="mt-4 text-balance text-display-md sm:text-display-lg">Heirlooms, made for every day</h1>
          <p className="mt-6 max-w-lg text-[17px] leading-8 text-ink-soft">
            Swarnika — from <em>swarna</em>, gold — brings the craft of India's karigars online: hallmarked gold, certified diamonds and
            sterling silver, priced transparently and delivered insured to your door.
          </p>
        </div>
        <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-ivory-100 lg:aspect-[5/4]">
          <img src={mediaUrl('/media/banner/festive.svg?layout=wide')} alt="" className="banner-image" />
        </div>
      </section>
      <section className="container-page mt-16 grid gap-6 md:grid-cols-3">
        {[
          { icon: Hammer, title: 'Crafted by hand', body: 'Each piece is made by artisan families in Mumbai, Coimbatore and Jaipur, using techniques passed down for generations.' },
          { icon: ShieldCheck, title: 'Purity you can verify', body: 'Every gold piece carries a BIS hallmark with a unique HUID, and every diamond above 0.10 ct comes with an IGI certificate.' },
          { icon: Sparkles, title: 'Honest pricing', body: 'Prices include GST, with metal value, making charges and stone value shown clearly. Lifetime exchange at the current gold rate.' },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="card p-6">
            <Icon className="h-8 w-8 text-ink" />
            <h2 className="mt-4 text-lg">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">{body}</p>
          </div>
        ))}
      </section>
      <section className="container-page mt-16"><TrustStrip /></section>
      <section className="container-page mt-16 text-center">
        <Compass className="mx-auto h-8 w-8 text-ink" />
        <p className="mx-auto mt-3 max-w-2xl text-ink-soft">
          Swarnika is a demonstration store. Products, customers and orders are sample data, and no real payments are processed.
        </p>
        <Link to="/products" className="btn-primary mt-6">Explore the collection</Link>
      </section>
    </div>
  );
}

function PolicyPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  useDocumentTitle(title);
  return (
    <div className="container-page max-w-3xl py-10">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: title }]} />
      <h1 className="text-display-sm sm:text-display-md">{title}</h1>
      <p className="mt-2 text-sm text-ink-muted">Last updated {updated}</p>
      <div className="mt-4"><Alert kind="info">Swarnika is a demo store. This policy is sample content for demonstration only.</Alert></div>
      <div className="prose-policy mt-6">{children}</div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PolicyPage title="Privacy Policy" updated="1 December 2026">
      <h2>What we collect</h2>
      <ul>
        <li>Account details you give us: name, email, mobile number and optional date of birth.</li>
        <li>Delivery addresses you save, and your orders, bag and wishlist.</li>
        <li>For card payments, only the card brand and last four digits — never the full number or CVV.</li>
      </ul>
      <h2>How we use it</h2>
      <p>To process and deliver your orders, keep your bag and wishlist in sync across devices, provide customer support, and — only if you subscribe — send newsletters.</p>
      <h2>How we protect it</h2>
      <p>Passwords are stored as salted bcrypt hashes. Sessions use secure, httpOnly cookies that scripts on the page cannot read. Logging out revokes your session on the server.</p>
      <h2>Sharing</h2>
      <p>We share your delivery details with our logistics partner only to deliver your order. We do not sell personal data.</p>
      <h2>Your choices</h2>
      <p>You can update your profile and addresses at any time from My Account, and unsubscribe from emails using the link in any newsletter. To delete your account, contact care@swarnika.example.</p>
    </PolicyPage>
  );
}

export function TermsPage() {
  return (
    <PolicyPage title="Terms & Conditions" updated="1 December 2026">
      <h2>Pricing</h2>
      <p>All prices are in Indian Rupees and include 3% GST. Gold prices depend on the metal rate, and the price you see at checkout is the price you pay.</p>
      <h2>Orders and payment</h2>
      <p>An order is confirmed when payment succeeds or, for Cash on Delivery, when it is placed. Orders awaiting online payment are held for you until you pay or cancel.</p>
      <h2>Shipping</h2>
      <ul>
        <li>Standard insured delivery: ₹99, free on orders above ₹5,000, 5 business days.</li>
        <li>Express insured delivery: ₹249, 2 business days.</li>
        <li>OTP verification is needed at delivery for every order.</li>
      </ul>
      <h2>Cancellations and returns</h2>
      <p>You can cancel an order until it ships. Paid orders are refunded to the original payment method within 5–7 business days. Unworn items can be returned within 15 days of delivery.</p>
      <h2>Coupons</h2>
      <p>One coupon per order. Coupons have minimum order values, validity dates and usage limits, as shown with each offer.</p>
    </PolicyPage>
  );
}

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <EmptyState
      icon={<Compass className="h-9 w-9" />}
      title="This page wandered off"
      body="The link may be broken or the page may have moved."
      action={<div className="flex gap-2"><Link to="/" className="btn-primary">Go home</Link><Link to="/products" className="btn-outline">Shop jewellery</Link></div>}
    />
  );
}
