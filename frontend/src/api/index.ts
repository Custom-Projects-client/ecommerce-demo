import { http } from './client';
import type {
  Address, AddressInput, Brand, Cart, Category, Coupon, HomeData, Order, OrderStatus, OrderSummary, Pagination,
  PaymentMethod, PaymentResult, ProductCard, ProductDetails, ProductList, Review, ShippingMethod, User, Wishlist,
} from './types';

export type ProductQuery = Partial<{
  page: number;
  limit: number;
  q: string;
  category: string;
  brand: string;
  metal: string;
  gender: string;
  minPrice: number;
  maxPrice: number;
  minRating: number;
  inStock: boolean;
  onSale: boolean;
  sort: string;
}>;

const clean = (q: object) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null));

export const authApi = {
  register: (body: { firstName: string; lastName: string; email: string; phone: string; password: string }) =>
    http.post<{ user: User }>('/auth/register', body).then((r) => r.data.user),
  login: (identifier: string, password: string) =>
    http.post<{ user: User }>('/auth/login', { identifier, password }).then((r) => r.data.user),
  logout: () => http.post('/auth/logout'),
  me: () => http.get<{ user: User }>('/auth/me').then((r) => r.data.user),
  forgotPassword: (email: string) =>
    http.post<{ message: string; demoResetToken: string | null }>('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (token: string, password: string) =>
    http.post<{ message: string }>('/auth/reset-password', { token, password }).then((r) => r.data),
};

export const catalogApi = {
  home: () => http.get<HomeData>('/home').then((r) => r.data),
  products: (q: ProductQuery) => http.get<ProductList>('/products', { params: clean(q) }).then((r) => r.data),
  categoryProducts: (slug: string, q: ProductQuery) =>
    http.get<ProductList>(`/categories/${slug}/products`, { params: clean(q) }).then((r) => r.data),
  featured: (type: 'featured' | 'trending' | 'bestsellers' | 'new', limit = 8) =>
    http.get<{ items: ProductCard[] }>('/products/featured', { params: { type, limit } }).then((r) => r.data.items),
  search: (q: string, limit = 6) =>
    http
      .get<{ products: ProductCard[]; categories: { id: string; name: string; slug: string }[] }>('/products/search', { params: { q, limit } })
      .then((r) => r.data),
  product: (idOrSlug: string) => http.get<ProductDetails>(`/products/${idOrSlug}`).then((r) => r.data),
  reviews: (idOrSlug: string, page = 1, limit = 5) =>
    http.get<{ items: Review[]; pagination: Pagination }>(`/products/${idOrSlug}/reviews`, { params: { page, limit } }).then((r) => r.data),
  addReview: (idOrSlug: string, body: { rating: number; title: string; comment: string }) =>
    http.post<{ review: Review }>(`/products/${idOrSlug}/reviews`, body).then((r) => r.data.review),
  categories: () => http.get<{ items: Category[] }>('/categories').then((r) => r.data.items),
  brands: () => http.get<{ items: Brand[] }>('/brands').then((r) => r.data.items),
  coupons: () => http.get<{ items: Coupon[] }>('/coupons').then((r) => r.data.items),
  subscribe: (email: string) => http.post<{ message: string }>('/newsletter', { email }).then((r) => r.data.message),
  contact: (body: { name: string; email: string; phone?: string; subject: string; message: string }) =>
    http.post<{ message: string; reference: string }>('/contact', body).then((r) => r.data),
};

export const cartApi = {
  get: (shipping: ShippingMethod = 'STANDARD') => http.get<{ cart: Cart }>('/cart', { params: { shipping } }).then((r) => r.data.cart),
  add: (variantId: string, quantity = 1) => http.post<{ cart: Cart }>('/cart', { variantId, quantity }).then((r) => r.data.cart),
  update: (itemId: string, quantity: number) => http.put<{ cart: Cart }>(`/cart/${itemId}`, { quantity }).then((r) => r.data.cart),
  remove: (itemId: string) => http.delete<{ cart: Cart }>(`/cart/${itemId}`).then((r) => r.data.cart),
  merge: (items: { variantId: string; quantity: number }[]) => http.post<{ cart: Cart }>('/cart/merge', { items }).then((r) => r.data.cart),
  applyCoupon: (code: string) => http.post<{ cart: Cart }>('/cart/coupon', { code }).then((r) => r.data.cart),
  removeCoupon: () => http.delete<{ cart: Cart }>('/cart/coupon').then((r) => r.data.cart),
};

export const wishlistApi = {
  get: () => http.get<{ wishlist: Wishlist }>('/wishlist').then((r) => r.data.wishlist),
  add: (productId: string) => http.post<{ wishlist: Wishlist }>('/wishlist', { productId }).then((r) => r.data.wishlist),
  remove: (productId: string) => http.delete<{ wishlist: Wishlist }>(`/wishlist/${productId}`).then((r) => r.data.wishlist),
  moveToCart: (productId: string, variantId?: string) =>
    http.post<{ wishlist: Wishlist; cart: Cart }>(`/wishlist/${productId}/move-to-cart`, { variantId }).then((r) => r.data),
};

export const customerApi = {
  profile: () =>
    http.get<{ user: User; stats: { orderCount: number; wishlistCount: number; addressCount: number } }>('/customers/profile').then((r) => r.data),
  updateProfile: (body: { firstName: string; lastName: string; phone: string; dateOfBirth: string | null }) =>
    http.put<{ user: User }>('/customers/profile', body).then((r) => r.data.user),
  changePassword: (currentPassword: string, newPassword: string) =>
    http.put<{ message: string }>('/customers/password', { currentPassword, newPassword }).then((r) => r.data.message),
  addresses: () => http.get<{ items: Address[]; states: string[] }>('/customers/addresses').then((r) => r.data),
  addAddress: (body: AddressInput) => http.post<{ items: Address[] }>('/customers/addresses', body).then((r) => r.data.items),
  updateAddress: (id: string, body: AddressInput) => http.put<{ items: Address[] }>(`/customers/addresses/${id}`, body).then((r) => r.data.items),
  setDefaultAddress: (id: string) => http.post<{ items: Address[] }>(`/customers/addresses/${id}/default`).then((r) => r.data.items),
  deleteAddress: (id: string) => http.delete<{ items: Address[] }>(`/customers/addresses/${id}`).then((r) => r.data.items),
};

export const orderApi = {
  create: (body: { addressId: string; shippingMethod: ShippingMethod; paymentMethod: PaymentMethod; notes?: string }) =>
    http.post<{ order: Order }>('/orders', body).then((r) => r.data.order),
  list: (page = 1, status?: OrderStatus) =>
    http.get<{ items: OrderSummary[]; pagination: Pagination }>('/orders', { params: clean({ page, status }) }).then((r) => r.data),
  get: (id: string) => http.get<{ order: Order }>(`/orders/${id}`).then((r) => r.data.order),
  cancel: (id: string, reason?: string) => http.post<{ order: Order }>(`/orders/${id}/cancel`, { reason }).then((r) => r.data.order),
  payUpi: (orderId: string, upiId: string) =>
    http.post<PaymentResult>('/payments/demo', { orderId, method: 'UPI', upiId }).then((r) => r.data),
  payCard: (orderId: string, card: { number: string; expiry: string; cvv: string; name: string }) =>
    http.post<PaymentResult>('/payments/demo', { orderId, method: 'CARD', card }).then((r) => r.data),
};
