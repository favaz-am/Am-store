"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ProductFormModal } from "./ProductFormModal";
import type { ProductDTO, StockStatus } from "./types";

type StockFilter = "ALL" | StockStatus;

const STOCK_FILTER_OPTIONS: Array<{ value: StockFilter; label: string }> = [
  { value: "ALL", label: "All Stock" },
  { value: "IN_STOCK", label: "In Stock" },
  { value: "LOW_STOCK", label: "Low Stock" },
  { value: "OUT_OF_STOCK", label: "Out of Stock" },
];

function getStockBadgeProps(status: StockStatus): { label: string; className: string } {
  switch (status) {
    case "IN_STOCK":
      return {
        label: "In Stock",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "LOW_STOCK":
      return {
        label: "Low Stock",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "OUT_OF_STOCK":
      return {
        label: "Out of Stock",
        className: "bg-red-50 text-red-700 border-red-200",
      };
  }
}

function formatPrice(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function ProductsManager() {
  const searchParams = useSearchParams();
  const initialStockParam = searchParams.get("stockStatus");
  const initialFilter: StockFilter =
    initialStockParam === "IN_STOCK" ||
    initialStockParam === "LOW_STOCK" ||
    initialStockParam === "OUT_OF_STOCK"
      ? initialStockParam
      : "ALL";

  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>(initialFilter);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingStockIds, setSavingStockIds] = useState<Record<string, boolean>>({});
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<ProductDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(true);
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      try {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (stockFilter !== "ALL") params.set("stockStatus", stockFilter);

        const queryString = params.toString();
        const url = queryString
          ? `/api/admin/products?${queryString}`
          : "/api/admin/products";

        const response = await fetch(url, { signal: controller.signal });
        const data = (await response.json()) as {
          products?: ProductDTO[];
          error?: string;
        };

        if (!response.ok || !data.products) {
          setError(data.error ?? "Failed to load products.");
          setIsLoading(false);
          return;
        }

        setError(null);
        setProducts(data.products);
        setStockDrafts(
          Object.fromEntries(
            data.products.map((p) => [p._id, String(p.stockCount)])
          )
        );
        setIsLoading(false);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError("Network error while loading products.");
        setIsLoading(false);
      }
    }

    void loadProducts();
    return () => controller.abort();
  }, [debouncedSearch, stockFilter, reloadNonce]);

  async function updateStockCount(product: ProductDTO, nextStock: number) {
    const clamped = Math.max(0, Math.floor(nextStock));
    if (clamped === product.stockCount) {
      setStockDrafts((prev) => ({ ...prev, [product._id]: String(product.stockCount) }));
      return;
    }

    setSavingStockIds((prev) => ({ ...prev, [product._id]: true }));
    setError(null);

    try {
      const response = await fetch(`/api/admin/products/${product._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stockCount: clamped }),
      });

      const data = (await response.json()) as {
        product?: ProductDTO;
        error?: string;
      };

      if (!response.ok || !data.product) {
        setError(data.error ?? "Failed to update stock.");
        setStockDrafts((prev) => ({ ...prev, [product._id]: String(product.stockCount) }));
        return;
      }

      const updated = data.product;
      setProducts((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setStockDrafts((prev) => ({ ...prev, [updated._id]: String(updated.stockCount) }));
    } catch {
      setError("Network error while updating stock.");
      setStockDrafts((prev) => ({ ...prev, [product._id]: String(product.stockCount) }));
    } finally {
      setSavingStockIds((prev) => ({ ...prev, [product._id]: false }));
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTarget) return;
    setIsDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/products/${deletingTarget._id}`, {
        method: "DELETE",
      });

      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok) {
        setError(data.error ?? "Failed to delete product.");
        return;
      }

      setProducts((prev) => prev.filter((item) => item._id !== deletingTarget._id));
      setDeletingTarget(null);
    } catch {
      setError("Network error while deleting product.");
    } finally {
      setIsDeleting(false);
    }
  }

  function handleSaved(saved: ProductDTO, isEdit: boolean) {
    setModalOpen(false);
    setEditingProduct(null);
    if (isEdit) {
      setProducts((prev) => prev.map((p) => (p._id === saved._id ? saved : p)));
      setStockDrafts((prev) => ({ ...prev, [saved._id]: String(saved.stockCount) }));
    } else {
      setIsLoading(true);
      setReloadNonce((n) => n + 1);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Products &amp; Inventory
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage catalog items, pricing, Cloudinary images, and live stock levels.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          + Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, SKU, category, or tag..."
            aria-label="Search products"
            className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Stock status filter">
          {STOCK_FILTER_OPTIONS.map((option) => {
            const active = stockFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  if (option.value !== stockFilter) {
                    setIsLoading(true);
                    setStockFilter(option.value);
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Products Table */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            Loading products...
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-zinc-800">No products found</p>
            <p className="mt-1 text-xs text-zinc-500">
              {debouncedSearch || stockFilter !== "ALL"
                ? "Try adjusting your search query or stock filter."
                : "Click \"+ Add Product\" to create your first item."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Quick Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 bg-white">
                {products.map((product) => {
                  const badge = getStockBadgeProps(product.stockStatus);
                  const isRowSaving = Boolean(savingStockIds[product._id]);
                  const primaryImage = product.images[0];
                  const draftValue = stockDrafts[product._id] ?? String(product.stockCount);

                  return (
                    <tr key={product._id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
                            {primaryImage ? (
                              <Image
                                src={primaryImage.url}
                                alt={primaryImage.alt || product.title}
                                fill
                                sizes="48px"
                                className="object-cover"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-zinc-900">
                              {product.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                              <span className="truncate">/{product.slug}</span>
                              {!product.isActive && (
                                <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                                  Inactive
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 font-mono text-xs text-zinc-700">
                        {product.sku}
                      </td>

                      <td className="px-4 py-3 text-zinc-700">{product.category}</td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900">
                          {formatPrice(product.price)}
                        </div>
                        {product.compareAtPrice != null && (
                          <div className="text-xs text-zinc-400 line-through">
                            {formatPrice(product.compareAtPrice)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isRowSaving || product.stockCount <= 0}
                            onClick={() =>
                              void updateStockCount(product, product.stockCount - 1)
                            }
                            aria-label={`Decrease stock for ${product.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded border border-zinc-300 bg-white text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            disabled={isRowSaving}
                            value={draftValue}
                            onChange={(e) =>
                              setStockDrafts((prev) => ({
                                ...prev,
                                [product._id]: e.target.value,
                              }))
                            }
                            onBlur={() => {
                              const parsed = Number(draftValue);
                              if (Number.isInteger(parsed) && parsed >= 0) {
                                void updateStockCount(product, parsed);
                              } else {
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [product._id]: String(product.stockCount),
                                }));
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.currentTarget.blur();
                              }
                            }}
                            aria-label={`Stock count for ${product.title}`}
                            className="h-7 w-14 rounded border border-zinc-300 px-1.5 text-center text-xs font-medium text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-50"
                          />
                          <button
                            type="button"
                            disabled={isRowSaving}
                            onClick={() =>
                              void updateStockCount(product, product.stockCount + 1)
                            }
                            aria-label={`Increase stock for ${product.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded border border-zinc-300 bg-white text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(product);
                              setModalOpen(true);
                            }}
                            className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTarget(product)}
                            className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <ProductFormModal
          product={editingProduct}
          onClose={() => {
            setModalOpen(false);
            setEditingProduct(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="delete-modal-title" className="text-lg font-semibold text-zinc-900">
              Delete Product
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-zinc-900">
                {deletingTarget.title}
              </span>{" "}
              ({deletingTarget.sku})? This will also remove its images from Cloudinary.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingTarget(null)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Delete Product"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
