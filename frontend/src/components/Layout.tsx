import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { catalogApi } from '@/api';
import type { Category } from '@/api/types';
import { useAppSelector } from '@/store';
import { Footer } from './Footer';
import { Header } from './Header';
import { PageLoader, Toasts } from './ui';

export function Layout() {
  const [categories, setCategories] = useState<Category[]>([]);
  const { pathname } = useLocation();
  useEffect(() => {
    catalogApi.categories().then(setCategories).catch(() => setCategories([]));
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow-pop">
        Skip to content
      </a>
      <Header categories={categories} />
      {/* Re-keyed on route change for a subtle fade between pages */}
      <main id="main" key={pathname} className="flex-1 animate-fade-in">
        <Outlet />
      </main>
      <div className="pb-14 lg:pb-0">
        <Footer categories={categories} />
      </div>
      <Toasts />
    </div>
  );
}

/** Sends logged-out visitors to /login and brings them back afterwards. */
export function RequireAuth({ children }: { children: JSX.Element }) {
  const { user, status } = useAppSelector((s) => s.auth);
  const location = useLocation();
  if (status !== 'ready') return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}
