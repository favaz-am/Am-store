"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";

export function Navbar() {
  const { itemCount, openCart } = useCart();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold tracking-wider text-white">
            AM
          </span>
          <span className="text-lg font-semibold tracking-tight text-zinc-900">
            Am-store
          </span>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-6" aria-label="Main navigation">
          <Link
            href="/"
            className="text-sm font-medium text-zinc-700 transition hover:text-zinc-950"
          >
            Shop
          </Link>
          <Link
            href="/admin/login"
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 sm:text-sm"
          >
            Admin Demo
          </Link>

          <button
            type="button"
            onClick={openCart}
            aria-label={`Shopping cart (${itemCount} items)`}
            className="relative inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 sm:text-sm"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="h-4 w-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007Z"
              />
            </svg>
            <span className="hidden sm:inline">Cart</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold text-zinc-900">
              {itemCount}
            </span>
          </button>
        </nav>
      </div>
    </header>
  );
}
