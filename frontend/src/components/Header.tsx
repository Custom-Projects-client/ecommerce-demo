import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Heart, Home, LayoutGrid, LogOut, Menu, Package, Search, ShoppingBag, User, X } from 'lucide-react';
import { catalogApi } from '@/api';
import type { Category, ProductCard } from '@/api/types';
import { formatINR } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import { hideBagDrawer, logout, pushToast, selectCartCount, useAppDispatch, useAppSelector } from '@/store';
import { guestSubtotal } from '@/store/guestCart';
import { mediaUrl } from '@/lib/media';
import { Spinner } from './ui';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Swarnika home">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <path d="M16 3 27 13 16 29 5 13Z" fill="none" stroke={light ? '#fff' : '#1A1714'} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M5 13h22M11 13l5 16 5-16M11 13l5-10 5 10" fill="none" stroke={light ? '#fff' : '#1A1714'} strokeWidth="1.1" strokeLinejoin="round" opacity=".55" />
      </svg>
      <span className={`font-display text-[19px] font-bold uppercase tracking-[0.18em] ${light ? 'text-white' : 'text-ink'}`}>Swarnika</span>
    </Link>
  );
}

const iconProps = { strokeWidth: 1.6, className: 'h-[21px] w-[21px]' } as const;

function useOutside(ref: React.RefObject<HTMLElement>, onOut: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onOut();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOut]);
}

export function SearchBox({ onDone, autoFocus = false, size = 'md' }: { onDone?: () => void; autoFocus?: boolean; size?: 'md' | 'lg' }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ products: ProductCard[]; categories: { name: string; slug: string }[] } | null>(null);
  const debounced = useDebounced(q.trim(), 220);
  const box = useRef<HTMLDivElement>(null);
  useOutside(box, () => setOpen(false));

  useEffect(() => {
    if (debounced.length < 2) return setResults(null);
    let live = true;
    setLoading(true);
    catalogApi
      .search(debounced, 5)
      .then((r) => live && setResults(r))
      .catch(() => live && setResults(null))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [debounced]);

  const submit = (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    onDone?.();
    navigate(`/products?q=${encodeURIComponent(q.trim())}`);
  };
  const go = (to: string) => {
    setOpen(false);
    setQ('');
    onDone?.();
    navigate(to);
  };

  return (
    <div ref={box} className="relative w-full">
      <form onSubmit={submit} role="search">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          autoFocus={autoFocus}
          placeholder="Search jewellery"
          className={`input border-transparent bg-ivory-100 pl-10 pr-9 shadow-none focus:bg-white ${size === 'lg' ? 'h-12' : 'h-10 text-sm'}`}
          aria-label="Search products"
          aria-expanded={open && Boolean(results)}
          aria-controls="search-suggestions"
        />
        {loading && <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />}
      </form>
      {open && results && debounced.length >= 2 && (
        <div id="search-suggestions" className="absolute inset-x-0 top-full z-50 mt-2 animate-fade-in overflow-hidden rounded-xl border border-ivory-200 bg-white shadow-pop">
          {results.categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-b border-ivory-200 p-3">
              {results.categories.map((c) => (
                <button key={c.slug} onClick={() => go(`/category/${c.slug}`)} className="rounded-md bg-ivory-100 px-2.5 py-1 text-xs font-medium hover:bg-ivory-200">
                  {c.name}
                </button>
              ))}
            </div>
          )}
          {results.products.length ? (
            <ul className="py-1">
              {results.products.map((p) => (
                <li key={p.id}>
                  <button onClick={() => go(`/product/${p.slug}`)} className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-ivory-100">
                    <img src={p.images[0]?.url} alt="" className="h-11 w-11 rounded-md object-cover object-center" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="text-xs text-ink-muted">{p.category.name}</span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">{formatINR(p.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-ink-muted">No pieces match “{debounced}”.</p>
          )}
          <button onClick={() => submit()} className="flex w-full items-center justify-between border-t border-ivory-200 px-4 py-3 text-left text-sm font-medium hover:bg-ivory-100">
            See all results for “{debounced}” <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function AccountMenu() {
  const user = useAppSelector((s) => s.auth.user)!;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  const signOut = async () => {
    setOpen(false);
    await dispatch(logout());
    dispatch(pushToast({ kind: 'info', message: 'You have been logged out' }));
    navigate('/');
  };
  return (
    <div ref={ref} className="relative">
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Account menu">
        <User {...iconProps} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-60 animate-fade-in overflow-hidden rounded-xl border border-ivory-200 bg-white py-2 shadow-pop">
          <div className="px-4 pb-2 pt-1">
            <p className="text-sm font-semibold">{user.firstName} {user.lastName}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
          </div>
          <div className="divider my-1" />
          {[
            { to: '/account', label: 'Profile', icon: User },
            { to: '/account/orders', label: 'Orders', icon: Package },
            { to: '/wishlist', label: 'Wishlist', icon: Heart },
          ].map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-ivory-100">
              <Icon className="h-4 w-4 text-ink-muted" strokeWidth={1.75} /> {label}
            </Link>
          ))}
          <div className="divider my-1" />
          <button onClick={signOut} className="flex w-full items-center gap-3 px-4 py-2 text-sm text-ink-soft hover:bg-ivory-100">
            <LogOut className="h-4 w-4" strokeWidth={1.75} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

function MegaMenu({ categories, onClose }: { categories: Category[]; onClose: () => void }) {
  const feature = categories.find((c) => c.slug === 'necklaces') ?? categories[0];
  return (
    <div className="absolute inset-x-0 top-full z-40 animate-fade-in border-b border-ivory-200 bg-white shadow-lift" onMouseLeave={onClose}>
      <div className="container-page grid grid-cols-[1fr_320px] gap-10 py-8">
        <div>
          <p className="eyebrow mb-4">Shop by category</p>
          <ul className="grid grid-cols-3 gap-x-8 gap-y-1">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} onClick={onClose} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-ivory-100">
                  <img src={c.imageUrl} alt="" className="h-10 w-10 rounded-md object-cover object-center" />
                  <span>
                    <span className="block text-sm font-medium">{c.name}</span>
                    <span className="text-xs text-ink-muted">{c.productCount} designs</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {feature && (
          <Link to="/products?sort=newest" onClick={onClose} className="group relative block overflow-hidden rounded-xl bg-ivory-100">
            <div className="relative aspect-[4/5]"><img src={mediaUrl('/media/banner/bridal.svg')} alt="" className="banner-image absolute inset-0 transition duration-700 group-hover:scale-[1.03]" /></div>
            <div className="absolute inset-x-0 bottom-0 bg-white/90 p-4 backdrop-blur">
              <p className="eyebrow">New season</p>
              <p className="mt-1 flex items-center justify-between font-display text-lg font-semibold">The Bridal Edit <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></p>
            </div>
          </Link>
        )}
      </div>
    </div>
  );
}

function BagDrawer() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const item = useAppSelector((s) => s.ui.bagDrawer);
  const user = useAppSelector((s) => s.auth.user);
  const { cart, guest } = useAppSelector((s) => s.cart);
  const count = useAppSelector(selectCartCount);
  const close = () => dispatch(hideBagDrawer());
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    const t = setTimeout(close, 8000);
    return () => {
      document.removeEventListener('keydown', onKey);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);
  if (!item) return null;
  const subtotal = user ? (cart?.totals.subtotal ?? 0) : guestSubtotal(guest);
  const go = (to: string) => {
    close();
    navigate(to);
  };
  return (
    <div className="fixed inset-0 z-[55]" role="dialog" aria-label="Added to bag">
      <div className="absolute inset-0 animate-fade-in bg-ink/20" onClick={close} />
      <div className="absolute inset-x-0 bottom-0 animate-slide-up rounded-t-2xl bg-white p-5 shadow-pop pb-safe sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-4 sm:w-[380px] sm:animate-fade-up sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>
            Added to your bag
          </p>
          <button className="icon-btn -mr-2 h-8 w-8" onClick={close} aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 flex gap-3">
          {item.image && <img src={item.image} alt="" className="h-20 w-16 rounded-lg object-cover object-center" />}
          <div className="min-w-0 flex-1 text-sm">
            <p className="line-clamp-2 font-medium">{item.name}</p>
            <p className="text-xs text-ink-muted">{item.variantName !== 'Default option' ? item.variantName : ''}{item.quantity > 1 ? ` · Qty ${item.quantity}` : ''}</p>
            <p className="mt-1 font-semibold tabular-nums">{formatINR(item.price * item.quantity)}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-ivory-200 pt-4 text-sm">
          <span className="text-ink-soft">Bag subtotal ({count} {count === 1 ? 'item' : 'items'})</span>
          <span className="font-semibold tabular-nums">{formatINR(subtotal)}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn-outline" onClick={() => go('/cart')}>View bag</button>
          <button className="btn-primary" onClick={() => go(user ? '/checkout' : '/cart')}>Checkout</button>
        </div>
      </div>
    </div>
  );
}

const HIDE_TABBAR = [/^\/product\//, /^\/checkout/];

function MobileTabBar() {
  const { pathname } = useLocation();
  const user = useAppSelector((s) => s.auth.user);
  const wish = useAppSelector((s) => s.wishlist.data?.productIds.length ?? 0);
  if (HIDE_TABBAR.some((r) => r.test(pathname))) return null;
  const tabs = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/categories', label: 'Shop', icon: LayoutGrid },
    { to: '/wishlist', label: 'Wishlist', icon: Heart, badge: wish },
    { to: user ? '/account' : '/login', label: user ? 'Account' : 'Log in', icon: User },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ivory-200 bg-white/95 backdrop-blur pb-safe lg:hidden" aria-label="Primary">
      <ul className="grid grid-cols-4">
        {tabs.map(({ to, label, icon: Icon, end, badge }) => (
          <li key={label}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) => `relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${isActive ? 'text-ink' : 'text-ink-muted'}`}
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.1 : 1.6} />
                  {label}
                  {badge ? <span className="absolute right-[calc(50%-18px)] top-2 h-2 w-2 rounded-full bg-maroon-700" aria-label={`${badge} saved`} /> : null}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Header({ categories }: { categories: Category[] }) {
  const user = useAppSelector((s) => s.auth.user);
  const cartCount = useAppSelector(selectCartCount);
  const wishCount = useAppSelector((s) => s.wishlist.data?.productIds.length ?? 0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mega, setMega] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setMega(false);
  }, [location.pathname, location.search]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
  }, [mobileOpen]);

  const count = (n: number) =>
    n > 0 && (
      <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold tabular-nums text-white">
        {n > 99 ? '99+' : n}
      </span>
    );
  const navLink = 'relative py-2 text-[14px] font-medium text-ink-soft transition hover:text-ink';

  return (
    <>
      <div className="bg-ink text-white">
        <p className="container-page py-2 text-center text-[12px] tracking-wide text-white/85">
          Complimentary insured shipping above ₹5,000 <span className="mx-2 text-white/30">|</span>
          <span className="hidden sm:inline">BIS hallmarked gold <span className="mx-2 text-white/30">|</span></span>
          Demo store — no real payments
        </p>
      </div>
      <header className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-shadow ${scrolled ? 'border-ivory-200 shadow-card' : 'border-transparent'}`}>
        <div className="container-page relative flex h-16 items-center gap-4 lg:h-[72px] lg:gap-10">
          <button className="icon-btn -ml-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu {...iconProps} />
          </button>
          <div className="absolute left-1/2 -translate-x-1/2 lg:static lg:translate-x-0">
            <Logo />
          </div>
          <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
            <button className={`${navLink} flex items-center gap-1 ${mega ? 'text-ink' : ''}`} onClick={() => setMega((m) => !m)} onMouseEnter={() => setMega(true)} aria-expanded={mega}>
              Jewellery <ChevronDown className={`h-3.5 w-3.5 transition ${mega ? 'rotate-180' : ''}`} />
            </button>
            <NavLink to="/products?sort=newest" className={navLink}>New In</NavLink>
            <NavLink to="/category/necklaces" className={navLink}>Bridal</NavLink>
            <NavLink to="/category/mens-collection" className={navLink}>Men</NavLink>
            <NavLink to="/category/gold-coins" className={navLink}>Gold Coins</NavLink>
            <NavLink to="/products?onSale=true" className={`${navLink} text-maroon-700 hover:text-maroon-800`}>Offers</NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <div className="hidden w-64 xl:block"><SearchBox /></div>
            <button className="icon-btn xl:hidden" onClick={() => setSearchOpen((o) => !o)} aria-label="Search" aria-expanded={searchOpen}>
              {searchOpen ? <X {...iconProps} /> : <Search {...iconProps} />}
            </button>
            <div className="hidden lg:block">
              {user ? (
                <AccountMenu />
              ) : (
                <Link to="/login" className="icon-btn" aria-label="Log in"><User {...iconProps} /></Link>
              )}
            </div>
            <Link to="/wishlist" className="icon-btn relative hidden lg:inline-flex" aria-label={`Wishlist, ${wishCount} items`}>
              <Heart {...iconProps} />
              {count(wishCount)}
            </Link>
            <Link to="/cart" className="icon-btn relative -mr-2 lg:mr-0" aria-label={`Shopping bag, ${cartCount} items`}>
              <ShoppingBag {...iconProps} />
              {count(cartCount)}
            </Link>
          </div>
        </div>
        {searchOpen && (
          <div className="container-page animate-fade-in pb-4 xl:hidden">
            <SearchBox autoFocus size="lg" onDone={() => setSearchOpen(false)} />
          </div>
        )}
        {mega && categories.length > 0 && <MegaMenu categories={categories} onClose={() => setMega(false)} />}
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-ink/30" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm animate-slide-left flex-col bg-white shadow-pop" role="dialog" aria-label="Menu">
            <div className="flex h-16 items-center justify-between border-b border-ivory-200 px-4">
              <Logo />
              <button className="icon-btn" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X {...iconProps} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5">
              <div className="grid grid-cols-2 gap-2">
                <Link to="/products?sort=newest" className="rounded-xl bg-ivory-100 p-4 text-sm font-semibold">New In</Link>
                <Link to="/products?onSale=true" className="rounded-xl bg-maroon-50 p-4 text-sm font-semibold text-maroon-800">Offers</Link>
              </div>
              <p className="eyebrow mb-2 mt-7">Categories</p>
              <ul className="divide-y divide-ivory-200">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link to={`/category/${c.slug}`} className="flex items-center gap-3 py-2.5 text-[15px]">
                      <img src={c.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover object-center" />
                      <span className="flex-1">{c.name}</span>
                      <span className="text-xs text-ink-muted">{c.productCount}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="eyebrow mb-2 mt-7">Help</p>
              <ul className="space-y-1 text-[15px]">
                {[['/account/orders', 'My orders'], ['/track-order', 'Track an order'], ['/contact', 'Contact us'], ['/about', 'Our story']].map(([to, label]) => (
                  <li key={to}><Link to={to} className="block py-2 text-ink-soft">{label}</Link></li>
                ))}
              </ul>
            </div>
            <div className="border-t border-ivory-200 p-4">
              {user ? (
                <p className="text-sm text-ink-soft">Signed in as <span className="font-semibold text-ink">{user.firstName}</span></p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/login" className="btn-primary">Log in</Link>
                  <Link to="/register" className="btn-outline">Create account</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <BagDrawer />
      <MobileTabBar />
    </>
  );
}
