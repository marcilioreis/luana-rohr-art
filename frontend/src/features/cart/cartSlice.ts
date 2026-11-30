import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";

export interface CartItem {
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  size: string;
  color: string | null;
  unitPrice: number;
  image?: string | null;
  quantity: number;
  maxStock: number;
}

interface CartState {
  items: CartItem[];
  // Abertura do minicart (drawer). Fica no slice para que qualquer tela — ex.: a
  // PDP ao adicionar — possa abrir o painel. Não é persistido.
  isOpen: boolean;
}

const STORAGE_KEY = "lra-cart";

function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function persist(items: CartItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignora falha de persistência (ex.: modo privado)
  }
}

const initialState: CartState = { items: loadCart(), isOpen: false };

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addItem: (state, action: PayloadAction<CartItem>) => {
      const incoming = action.payload;
      const existing = state.items.find(
        (i) => i.variantId === incoming.variantId,
      );
      if (existing) {
        existing.quantity = Math.min(
          existing.quantity + incoming.quantity,
          incoming.maxStock,
        );
      } else {
        state.items.push({
          ...incoming,
          quantity: Math.min(incoming.quantity, incoming.maxStock),
        });
      }
      persist(state.items);
    },
    updateQuantity: (
      state,
      action: PayloadAction<{ variantId: number; quantity: number }>,
    ) => {
      const item = state.items.find(
        (i) => i.variantId === action.payload.variantId,
      );
      if (item) {
        item.quantity = Math.max(
          1,
          Math.min(action.payload.quantity, item.maxStock),
        );
      }
      persist(state.items);
    },
    removeItem: (state, action: PayloadAction<number>) => {
      state.items = state.items.filter((i) => i.variantId !== action.payload);
      persist(state.items);
    },
    clearCart: (state) => {
      state.items = [];
      state.isOpen = false;
      persist(state.items);
    },
    openCart: (state) => {
      state.isOpen = true;
    },
    setCartOpen: (state, action: PayloadAction<boolean>) => {
      state.isOpen = action.payload;
    },
  },
});

export const {
  addItem,
  updateQuantity,
  removeItem,
  clearCart,
  openCart,
  setCartOpen,
} = cartSlice.actions;
export default cartSlice.reducer;

// Selectors
export const selectCartItems = (state: { cart: CartState }) => state.cart.items;
export const selectCartOpen = (state: { cart: CartState }) => state.cart.isOpen;
export const selectCartCount = (state: { cart: CartState }) =>
  state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
export const selectCartSubtotal = (state: { cart: CartState }) =>
  state.cart.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
