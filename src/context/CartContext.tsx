"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export const CART_STORAGE_KEY = "am_store_cart";
const CART_EVENT_NAME = "am-store-cart-updated";

export interface CartItem {
  productId: string;
  slug: string;
  title: string;
  sku: string;
  price: number;
  imageUrl: string;
  quantity: number;
  maxStock: number;
}

export type AddCartItemInput = Omit<CartItem, "quantity"> & {
  quantity?: number;
};

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: AddCartItemInput, quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

const EMPTY_CART: CartItem[] = [];
let cachedRawCart: string | null = null;
let cachedParsedCart: CartItem[] = EMPTY_CART;

function clampQuantity(quantity: number, maxStock: number): number {
  const safeMax = Math.max(1, Math.floor(maxStock));
  const safeQty = Math.floor(quantity);
  if (!Number.isFinite(safeQty)) return 1;
  return Math.min(safeMax, Math.max(1, safeQty));
}

function sanitizeCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return EMPTY_CART;

  const valid: CartItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<CartItem>;
    if (
      typeof item.productId !== "string" ||
      typeof item.slug !== "string" ||
      typeof item.title !== "string" ||
      typeof item.sku !== "string" ||
      typeof item.price !== "number" ||
      typeof item.maxStock !== "number" ||
      typeof item.quantity !== "number" ||
      item.maxStock <= 0
    ) {
      continue;
    }

    valid.push({
      productId: item.productId,
      slug: item.slug,
      title: item.title,
      sku: item.sku,
      price: Math.max(0, item.price),
      imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : "",
      maxStock: Math.max(1, Math.floor(item.maxStock)),
      quantity: clampQuantity(item.quantity, item.maxStock),
    });
  }

  return valid.length > 0 ? valid : EMPTY_CART;
}

function readCartSnapshot(): CartItem[] {
  if (typeof window === "undefined") return EMPTY_CART;

  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedRawCart) {
      return cachedParsedCart;
    }
    cachedRawCart = raw;
    if (!raw) {
      cachedParsedCart = EMPTY_CART;
      return cachedParsedCart;
    }
    cachedParsedCart = sanitizeCartItems(JSON.parse(raw));
    return cachedParsedCart;
  } catch {
    cachedParsedCart = EMPTY_CART;
    return cachedParsedCart;
  }
}

function getServerCartSnapshot(): CartItem[] {
  return EMPTY_CART;
}

function writeCartStorage(items: CartItem[]): void {
  if (typeof window === "undefined") return;

  const serialized = JSON.stringify(items);
  cachedRawCart = serialized;
  cachedParsedCart = items;
  window.localStorage.setItem(CART_STORAGE_KEY, serialized);
  window.dispatchEvent(new Event(CART_EVENT_NAME));
}

function subscribeToCart(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CART_STORAGE_KEY) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(CART_EVENT_NAME, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CART_EVENT_NAME, onStoreChange);
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeToCart,
    readCartSnapshot,
    getServerCartSnapshot
  );
  const [isOpen, setIsOpen] = useState(false);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((input: AddCartItemInput, quantityArg?: number) => {
    if (input.maxStock <= 0) return;

    const current = readCartSnapshot();
    const requestedQty = quantityArg ?? input.quantity ?? 1;
    const existingIndex = current.findIndex(
      (entry) => entry.productId === input.productId
    );

    if (existingIndex >= 0) {
      const existing = current[existingIndex];
      const nextMax = Math.max(1, Math.floor(input.maxStock));
      const nextQty = clampQuantity(existing.quantity + requestedQty, nextMax);
      const nextItems = current.map((entry, idx) =>
        idx === existingIndex
          ? {
              ...entry,
              title: input.title,
              slug: input.slug,
              sku: input.sku,
              price: input.price,
              imageUrl: input.imageUrl,
              maxStock: nextMax,
              quantity: nextQty,
            }
          : entry
      );
      writeCartStorage(nextItems);
      return;
    }

    const nextItem: CartItem = {
      productId: input.productId,
      slug: input.slug,
      title: input.title,
      sku: input.sku,
      price: Math.max(0, input.price),
      imageUrl: input.imageUrl,
      maxStock: Math.max(1, Math.floor(input.maxStock)),
      quantity: clampQuantity(requestedQty, input.maxStock),
    };
    writeCartStorage([...current, nextItem]);
  }, []);

  const removeItem = useCallback((productId: string) => {
    const current = readCartSnapshot();
    const nextItems = current.filter((item) => item.productId !== productId);
    writeCartStorage(nextItems);
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const current = readCartSnapshot();
    const nextItems = current.map((item) =>
      item.productId === productId
        ? { ...item, quantity: clampQuantity(quantity, item.maxStock) }
        : item
    );
    writeCartStorage(nextItems);
  }, []);

  const clearCart = useCallback(() => {
    writeCartStorage(EMPTY_CART);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotal,
      isOpen,
      openCart,
      closeCart,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    }),
    [
      items,
      itemCount,
      subtotal,
      isOpen,
      openCart,
      closeCart,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider.");
  }
  return ctx;
}
