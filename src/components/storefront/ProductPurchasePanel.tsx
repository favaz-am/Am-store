"use client";

import { useState } from "react";
import { useCart } from "@/context/CartContext";
import type { StockStatus } from "./types";

interface ProductPurchasePanelProps {
  productId: string;
  slug: string;
  title: string;
  sku: string;
  price: number;
  imageUrl: string;
  stockCount: number;
  stockStatus: StockStatus;
}

export function ProductPurchasePanel({
  productId,
  slug,
  title,
  sku,
  price,
  imageUrl,
  stockCount,
  stockStatus,
}: ProductPurchasePanelProps) {
  const { addItem, openCart } = useCart();
  const isOutOfStock = stockStatus === "OUT_OF_STOCK" || stockCount <= 0;
  const maxQuantity = Math.max(1, stockCount);
  const [quantity, setQuantity] = useState(1);

  function updateQuantity(next: number) {
    if (isOutOfStock) return;
    const clamped = Math.min(maxQuantity, Math.max(1, Math.floor(next)));
    setQuantity(clamped);
  }

  function handleAddToCart() {
    if (isOutOfStock) return;
    addItem(
      {
        productId,
        slug,
        title,
        sku,
        price,
        imageUrl,
        maxStock: stockCount,
      },
      quantity
    );
    openCart();
  }

  return (
    <div className="space-y-4 border-t border-zinc-200 pt-6">
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-zinc-700">Quantity</span>
        <div className="inline-flex items-center rounded-lg border border-zinc-300 bg-white">
          <button
            type="button"
            disabled={isOutOfStock || quantity <= 1}
            onClick={() => updateQuantity(quantity - 1)}
            aria-label="Decrease quantity"
            className="flex h-10 w-10 items-center justify-center text-base font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            -
          </button>
          <input
            type="number"
            min={1}
            max={maxQuantity}
            disabled={isOutOfStock}
            value={isOutOfStock ? 0 : quantity}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed)) {
                updateQuantity(parsed);
              }
            }}
            aria-label="Selected quantity"
            className="h-10 w-14 border-x border-zinc-200 text-center text-sm font-semibold text-zinc-900 outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
          />
          <button
            type="button"
            disabled={isOutOfStock || quantity >= maxQuantity}
            onClick={() => updateQuantity(quantity + 1)}
            aria-label="Increase quantity"
            className="flex h-10 w-10 items-center justify-center text-base font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>
        </div>

        {!isOutOfStock && (
          <span className="text-xs text-zinc-500">
            {stockCount} available
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={isOutOfStock}
        onClick={handleAddToCart}
        className={`w-full rounded-xl px-6 py-3.5 text-sm font-semibold transition ${
          isOutOfStock
            ? "cursor-not-allowed bg-zinc-200 text-zinc-500"
            : "bg-zinc-900 text-white hover:bg-zinc-800"
        }`}
      >
        {isOutOfStock ? "Out of Stock" : "Add to Cart"}
      </button>
    </div>
  );
}
