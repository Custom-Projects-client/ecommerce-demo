/** A guest's bag lives in localStorage until they log in, then it is merged into the saved cart. */
export interface GuestItem {
  variantId: string;
  quantity: number;
  productId: string;
  name: string;
  slug: string;
  variantName: string;
  price: number;
  mrp: number;
  image: string | null;
  maxQuantity: number;
}

const KEY = 'swarnika_guest_cart';

export function loadGuestCart(): GuestItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestCart(items: GuestItem[]) {
  try {
    if (items.length) localStorage.setItem(KEY, JSON.stringify(items));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable — the bag simply won't persist across reloads */
  }
}

export function addGuestItem(items: GuestItem[], item: GuestItem): GuestItem[] {
  const existing = items.find((i) => i.variantId === item.variantId);
  if (!existing) return [...items, { ...item, quantity: Math.min(item.quantity, item.maxQuantity) }];
  return items.map((i) =>
    i.variantId === item.variantId ? { ...i, quantity: Math.min(i.quantity + item.quantity, item.maxQuantity) } : i,
  );
}

export function guestSubtotal(items: GuestItem[]) {
  return items.reduce((s, i) => s + i.price * i.quantity, 0);
}
