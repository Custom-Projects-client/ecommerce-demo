export type Gender = 'WOMEN' | 'MEN' | 'KIDS' | 'UNISEX';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'COD' | 'UPI' | 'CARD';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type ShippingMethod = 'STANDARD' | 'EXPRESS';

export interface User {
  id: string;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  createdAt: string;
}

export interface Image {
  url: string;
  alt: string;
}

export interface ProductCard {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  price: number;
  mrp: number;
  discountPercent: number;
  metal: string;
  gender: Gender;
  ratingAvg: number;
  ratingCount: number;
  isNewArrival: boolean;
  isBestSeller: boolean;
  inStock: boolean;
  stockLeft: number;
  defaultVariantId: string | null;
  variantCount: number;
  images: Image[];
  brand: { id: string; name: string; slug: string };
  category: { id: string; name: string; slug: string };
}

export interface Variant {
  id: string;
  sku: string;
  name: string;
  purity: string | null;
  size: string | null;
  price: number;
  mrp: number;
  discountPercent: number;
  isDefault: boolean;
  stock: number;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface ProductDetails extends Omit<ProductCard, 'images' | 'brand' | 'inStock' | 'stockLeft' | 'defaultVariantId' | 'variantCount'> {
  sku: string;
  description: string;
  weightGrams: number;
  specifications: Record<string, string>;
  tags: string[];
  ratingBreakdown: { rating: number; count: number }[];
  images: (Image & { id: string })[];
  brand: { id: string; name: string; slug: string; description: string };
  variants: Variant[];
  related: ProductCard[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ProductList {
  items: ProductCard[];
  pagination: Pagination;
  facets: {
    brands: { slug: string; name: string; count: number }[];
    metals: { value: string; count: number }[];
    price: { min: number; max: number };
  };
  category?: { id: string; name: string; slug: string; description: string };
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl: string;
  isFeatured: boolean;
  productCount: number;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoUrl: string;
  productCount: number;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaLink: string;
  placement: 'HERO' | 'PROMO';
}

export interface Review {
  id: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  author: string;
  createdAt: string;
}

export interface HomeReview {
  id: string;
  rating: number;
  title: string;
  comment: string;
  author: string;
  city: string | null;
  product: { name: string; slug: string };
  isVerifiedPurchase: boolean;
}

export interface HomeData {
  heroBanners: Banner[];
  promoBanners: Banner[];
  categories: Category[];
  featured: ProductCard[];
  trending: ProductCard[];
  bestSellers: ProductCard[];
  newArrivals: ProductCard[];
  reviews: HomeReview[];
}

export interface Totals {
  subtotal: number;
  discount: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  savings: number;
}

export interface CartItem {
  id: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
  mrp: number;
  lineTotal: number;
  variantName: string;
  sku: string;
  stock: number;
  maxQuantity: number;
  issue: 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | null;
  product: { id: string; name: string; slug: string; metal: string; brand: string; image: Image | null };
}

export interface ShippingOption {
  method: ShippingMethod;
  label: string;
  fee: number;
  days: number;
  description: string;
}

export interface Cart {
  id: string;
  items: CartItem[];
  coupon: { code: string; description: string; discount: number; valid: boolean; message: string | null } | null;
  shippingMethod: ShippingMethod;
  shippingOptions: ShippingOption[];
  totals: Totals;
  hasIssues: boolean;
}

export interface Wishlist {
  items: { id: string; addedAt: string; product: ProductCard }[];
  productIds: string[];
}

export interface Address {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  type: 'HOME' | 'WORK' | 'OTHER';
  isDefault: boolean;
}

export type AddressInput = Omit<Address, 'id' | 'line2' | 'landmark'> & { line2?: string; landmark?: string };

export interface Coupon {
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT';
  value: number;
  minOrderValue: number;
  maxDiscount: number | null;
  expiresAt: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  statusLabel: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  total: number;
  itemCount: number;
  placedAt: string;
  estimatedDelivery: string;
  deliveredAt: string | null;
  previewItems: { productName: string; imageUrl: string; quantity: number }[];
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  statusLabel: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingMethod: ShippingMethod;
  shippingMethodLabel: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
  couponCode: string | null;
  shippingAddress: Omit<Address, 'id' | 'isDefault'>;
  notes: string | null;
  placedAt: string;
  estimatedDelivery: string;
  deliveredAt: string | null;
  cancelledAt: string | null;
  canCancel: boolean;
  canPay: boolean;
  items: {
    id: string;
    productId: string | null;
    variantId: string | null;
    productName: string;
    variantName: string;
    sku: string;
    imageUrl: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  payments: {
    id: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    transactionRef: string;
    instrument: string | null;
    failureReason: string | null;
    paidAt: string | null;
    createdAt: string;
  }[];
  history: { status: OrderStatus; label: string; note: string; at: string }[];
  tracking: { status: OrderStatus; label: string; done: boolean; current: boolean; at: string | null }[];
}

export interface PaymentResult {
  success: boolean;
  payment: { id: string; status: PaymentStatus; amount: number; transactionRef: string; instrument: string | null; failureReason: string | null };
  order: Order;
}
