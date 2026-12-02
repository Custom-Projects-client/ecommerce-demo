import { useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Layout, RequireAuth } from '@/components/Layout';
import { AddressesPage, ProfilePage } from '@/pages/AccountPages';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from '@/pages/AuthPages';
import CartPage from '@/pages/CartPage';
import CheckoutPage from '@/pages/CheckoutPage';
import { AboutPage, CategoriesPage, ContactPage, NotFoundPage, PrivacyPolicyPage, TermsPage } from '@/pages/ContentPages';
import HomePage from '@/pages/HomePage';
import { MyOrdersPage, OrderConfirmationPage, OrderDetailsPage, TrackOrderPage } from '@/pages/OrderPages';
import ProductDetailsPage from '@/pages/ProductDetailsPage';
import ProductListPage from '@/pages/ProductListPage';
import WishlistPage from '@/pages/WishlistPage';
import { bootstrapSession, useAppDispatch } from '@/store';

const auth = (el: JSX.Element) => <RequireAuth>{el}</RequireAuth>;

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/products', element: <ProductListPage /> },
      { path: '/search', element: <ProductListPage /> },
      { path: '/categories', element: <CategoriesPage /> },
      { path: '/category/:slug', element: <ProductListPage /> },
      { path: '/product/:slug', element: <ProductDetailsPage /> },
      { path: '/cart', element: <CartPage /> },
      { path: '/wishlist', element: auth(<WishlistPage />) },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/account', element: auth(<ProfilePage />) },
      { path: '/account/addresses', element: auth(<AddressesPage />) },
      { path: '/account/orders', element: auth(<MyOrdersPage />) },
      { path: '/account/orders/:id', element: auth(<OrderDetailsPage />) },
      { path: '/checkout', element: auth(<CheckoutPage />) },
      { path: '/checkout/order/:id', element: auth(<OrderConfirmationPage />) },
      { path: '/track-order', element: auth(<TrackOrderPage />) },
      { path: '/contact', element: <ContactPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/privacy-policy', element: <PrivacyPolicyPage /> },
      { path: '/terms', element: <TermsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(bootstrapSession());
  }, [dispatch]);
  return <RouterProvider router={router} />;
}
