import { configureStore, createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import { authApi, cartApi, wishlistApi } from '@/api';
import { errorMessage } from '@/api/client';
import type { Cart, ShippingMethod, User, Wishlist } from '@/api/types';
import { addGuestItem, loadGuestCart, saveGuestCart, type GuestItem } from './guestCart';

// ---------------- toasts ----------------
export interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  message: string;
  action?: { label: string; to: string };
}
let toastSeq = 1;
const toastSlice = createSlice({
  name: 'toasts',
  initialState: [] as Toast[],
  reducers: {
    pushToast: {
      reducer: (state, action: PayloadAction<Toast>) => [...state.slice(-3), action.payload],
      prepare: (t: Omit<Toast, 'id'>) => ({ payload: { ...t, id: toastSeq++ } }),
    },
    dismissToast: (state, action: PayloadAction<number>) => state.filter((t) => t.id !== action.payload),
  },
});
export const { pushToast, dismissToast } = toastSlice.actions;

// ---------------- auth ----------------
interface AuthState {
  user: User | null;
  status: 'idle' | 'loading' | 'ready';
}

export const bootstrapSession = createAsyncThunk('auth/bootstrap', async (_, { dispatch }) => {
  try {
    const user = await authApi.me();
    await dispatch(afterLogin());
    return user;
  } catch {
    return null;
  }
});

/** After login/register: merge the guest bag into the saved cart and load the wishlist. */
export const afterLogin = createAsyncThunk('auth/afterLogin', async (_, { dispatch }) => {
  const guest = loadGuestCart();
  if (guest.length) {
    try {
      const cart = await cartApi.merge(guest.map((g) => ({ variantId: g.variantId, quantity: g.quantity })));
      saveGuestCart([]);
      dispatch(cartSlice.actions.setGuest([]));
      dispatch(cartSlice.actions.setCart(cart));
    } catch {
      await dispatch(fetchCart());
    }
  } else {
    await dispatch(fetchCart());
  }
  await dispatch(fetchWishlist());
});

export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    await authApi.logout();
  } catch {
    /* even if the server call fails, clear the local session */
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, status: 'idle' } as AuthState,
  reducers: {
    setUser: (state, action: PayloadAction<User | null>) => {
      state.user = action.payload;
      state.status = 'ready';
    },
  },
  extraReducers: (b) => {
    b.addCase(bootstrapSession.pending, (s) => void (s.status = 'loading'));
    b.addCase(bootstrapSession.fulfilled, (s, a) => {
      s.user = a.payload;
      s.status = 'ready';
    });
    b.addCase(logout.fulfilled, (s) => void (s.user = null));
  },
});
export const { setUser } = authSlice.actions;

// ---------------- cart ----------------
interface CartState {
  cart: Cart | null;
  guest: GuestItem[];
  shipping: ShippingMethod;
  loading: boolean;
  /** variantId currently being added, to show button spinners */
  adding: string | null;
}

type RootLike = { auth: AuthState; cart: CartState };

export const fetchCart = createAsyncThunk('cart/fetch', async (_, { getState }) => {
  const { cart } = getState() as RootLike;
  return cartApi.get(cart.shipping);
});

export const setShipping = createAsyncThunk('cart/shipping', async (method: ShippingMethod) => cartApi.get(method));

export const addToCart = createAsyncThunk(
  'cart/add',
  async (item: GuestItem, { getState, rejectWithValue }) => {
    const { auth, cart } = getState() as RootLike;
    if (!auth.user) {
      const next = addGuestItem(cart.guest, item);
      saveGuestCart(next);
      return { guest: next };
    }
    try {
      return { cart: await cartApi.add(item.variantId, item.quantity) };
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

export const updateCartItem = createAsyncThunk(
  'cart/update',
  async ({ id, quantity }: { id: string; quantity: number }, { getState, rejectWithValue }) => {
    const { auth, cart } = getState() as RootLike;
    if (!auth.user) {
      const next = cart.guest.map((g) => (g.variantId === id ? { ...g, quantity: Math.min(quantity, g.maxQuantity) } : g));
      saveGuestCart(next);
      return { guest: next };
    }
    try {
      return { cart: await cartApi.update(id, quantity) };
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

export const removeCartItem = createAsyncThunk('cart/remove', async (id: string, { getState, rejectWithValue }) => {
  const { auth, cart } = getState() as RootLike;
  if (!auth.user) {
    const next = cart.guest.filter((g) => g.variantId !== id);
    saveGuestCart(next);
    return { guest: next };
  }
  try {
    return { cart: await cartApi.remove(id) };
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

const cartSlice = createSlice({
  name: 'cart',
  initialState: { cart: null, guest: loadGuestCart(), shipping: 'STANDARD', loading: false, adding: null } as CartState,
  reducers: {
    setCart: (s, a: PayloadAction<Cart>) => {
      s.cart = a.payload;
      s.shipping = a.payload.shippingMethod;
    },
    setGuest: (s, a: PayloadAction<GuestItem[]>) => void (s.guest = a.payload),
  },
  extraReducers: (b) => {
    b.addCase(fetchCart.pending, (s) => void (s.loading = true));
    b.addCase(fetchCart.fulfilled, (s, a) => {
      s.cart = a.payload;
      s.loading = false;
    });
    b.addCase(fetchCart.rejected, (s) => void (s.loading = false));
    b.addCase(setShipping.fulfilled, (s, a) => {
      s.cart = a.payload;
      s.shipping = a.payload.shippingMethod;
    });
    b.addCase(addToCart.pending, (s, a) => void (s.adding = a.meta.arg.variantId));
    b.addCase(addToCart.rejected, (s) => void (s.adding = null));
    for (const thunk of [addToCart, updateCartItem, removeCartItem]) {
      b.addCase(thunk.fulfilled, (s, a) => {
        s.adding = null;
        if (a.payload.cart) s.cart = a.payload.cart;
        if (a.payload.guest) s.guest = a.payload.guest;
      });
    }
    b.addCase(logout.fulfilled, (s) => {
      s.cart = null;
      s.shipping = 'STANDARD';
    });
  },
});
export const { setCart } = cartSlice.actions;

// ---------------- wishlist ----------------
export const fetchWishlist = createAsyncThunk('wishlist/fetch', () => wishlistApi.get());
export const toggleWishlist = createAsyncThunk(
  'wishlist/toggle',
  async ({ productId, inList }: { productId: string; inList: boolean }, { rejectWithValue }) => {
    try {
      return inList ? await wishlistApi.remove(productId) : await wishlistApi.add(productId);
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState: { data: null as Wishlist | null, pending: [] as string[] },
  reducers: {
    setWishlist: (s, a: PayloadAction<Wishlist>) => void (s.data = a.payload),
  },
  extraReducers: (b) => {
    b.addCase(fetchWishlist.fulfilled, (s, a) => void (s.data = a.payload));
    b.addCase(toggleWishlist.pending, (s, a) => void s.pending.push(a.meta.arg.productId));
    b.addCase(toggleWishlist.fulfilled, (s, a) => {
      s.data = a.payload;
      s.pending = s.pending.filter((id) => id !== a.meta.arg.productId);
    });
    b.addCase(toggleWishlist.rejected, (s, a) => void (s.pending = s.pending.filter((id) => id !== a.meta.arg.productId)));
    b.addCase(logout.fulfilled, (s) => void (s.data = null));
  },
});
export const { setWishlist } = wishlistSlice.actions;

// ---------------- ui (bag confirmation drawer) ----------------
const uiSlice = createSlice({
  name: 'ui',
  initialState: { bagDrawer: null as GuestItem | null },
  reducers: {
    showBagDrawer: (s, a: PayloadAction<GuestItem>) => void (s.bagDrawer = a.payload),
    hideBagDrawer: (s) => void (s.bagDrawer = null),
  },
});
export const { showBagDrawer, hideBagDrawer } = uiSlice.actions;

// ---------------- store ----------------
export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    cart: cartSlice.reducer,
    wishlist: wishlistSlice.reducer,
    toasts: toastSlice.reducer,
    ui: uiSlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

export const selectCartCount = (s: RootState) =>
  s.auth.user ? (s.cart.cart?.totals.itemCount ?? 0) : s.cart.guest.reduce((n, g) => n + g.quantity, 0);
export const selectWishlistIds = (s: RootState) => s.wishlist.data?.productIds ?? [];
