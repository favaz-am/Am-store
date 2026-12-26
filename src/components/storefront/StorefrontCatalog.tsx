"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ProductCard } from "./ProductCard";
import type { StorefrontProduct } from "./types";

type SortOption = "newest" | "price_asc" | "price_desc";

export function StorefrontCatalog() {
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [minPriceInput, setMinPriceInput] = useState("");
  const [maxPriceInput, setMaxPriceInput] = useState("");
  const [appliedMinPrice, setAppliedMinPrice] = useState("");
  const [appliedMaxPrice, setAppliedMaxPrice] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = searchInput.trim();
      const nextMin = minPriceInput.trim();
      const nextMax = maxPriceInput.trim();

      if (
        nextSearch !== appliedSearch ||
        nextMin !== appliedMinPrice ||
        nextMax !== appliedMaxPrice
      ) {
        setIsLoading(true);
        setAppliedSearch(nextSearch);
        setAppliedMinPrice(nextMin);
        setAppliedMaxPrice(nextMax);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [
    searchInput,
    minPriceInput,
    maxPriceInput,
    appliedSearch,
    appliedMinPrice,
    appliedMaxPrice,
  ]);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchCatalog() {
      try {
        const params = new URLSearchParams();
        if (appliedSearch) params.set("search", appliedSearch);
        if (selectedCategory !== "ALL") params.set("category", selectedCategory);
        if (appliedMinPrice) params.set("minPrice", appliedMinPrice);
        if (appliedMaxPrice) params.set("maxPrice", appliedMaxPrice);
        if (sort !== "newest") params.set("sort", sort);

        const query = params.toString();
        const url = query ? `/api/products?${query}` : "/api/products";

        const response = await fetch(url, { signal: controller.signal });
        const data = (await response.json()) as {
          products?: StorefrontProduct[];
          categories?: string[];
          error?: string;
        };

        if (!response.ok || !data.products) {
          setError(data.error ?? "Failed to load products.");
          setIsLoading(false);
          return;
        }

        setError(null);
        setProducts(data.products);
        if (Array.isArray(data.categories)) {
          setCategories(data.categories);
        }
        setIsLoading(false);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError("Unable to load products right now.");
        setIsLoading(false);
      }
    }

    void fetchCatalog();
    return () => controller.abort();
  }, [appliedSearch, selectedCategory, appliedMinPrice, appliedMaxPrice, sort]);

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    selectedCategory !== "ALL" ||
    minPriceInput.trim() !== "" ||
    maxPriceInput.trim() !== "" ||
    sort !== "newest";

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    const nextMin = minPriceInput.trim();
    const nextMax = maxPriceInput.trim();
    if (
      nextSearch !== appliedSearch ||
      nextMin !== appliedMinPrice ||
      nextMax !== appliedMaxPrice
    ) {
      setIsLoading(true);
      setAppliedSearch(nextSearch);
      setAppliedMinPrice(nextMin);
      setAppliedMaxPrice(nextMax);
    }
  }

  function handleResetFilters() {
    if (!hasActiveFilters) return;
    setIsLoading(true);
    setSearchInput("");
    setAppliedSearch("");
    setSelectedCategory("ALL");
    setMinPriceInput("");
    setMaxPriceInput("");
    setAppliedMinPrice("");
    setAppliedMaxPrice("");
    setSort("newest");
  }

  return (
    <div className="space-y-8">
      {/* Filter Bar */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-3 md:grid-cols-12"
        >
          <div className="md:col-span-5">
            <label htmlFor="catalog-search" className="sr-only">
              Search products
            </label>
            <input
              id="catalog-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products, tags, or SKU..."
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 md:col-span-4">
            <div>
              <label htmlFor="min-price" className="sr-only">
                Minimum price
              </label>
              <input
                id="min-price"
                type="number"
                min={0}
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                placeholder="Min ₹"
                className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="max-price" className="sr-only">
                Maximum price
              </label>
              <input
                id="max-price"
                type="number"
                min={0}
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                placeholder="Max ₹"
                className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 md:col-span-3">
            <label htmlFor="catalog-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => {
                const nextSort = e.target.value as SortOption;
                if (nextSort !== sort) {
                  setIsLoading(true);
                  setSort(nextSort);
                }
              }}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="shrink-0 rounded-xl border border-zinc-300 px-3 py-2.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                Reset
              </button>
            )}
          </div>
        </form>

        {/* Dynamic Category Chips */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by category"
        >
          <button
            type="button"
            onClick={() => {
              if (selectedCategory !== "ALL") {
                setIsLoading(true);
                setSelectedCategory("ALL");
              }
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              selectedCategory === "ALL"
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            All Categories
          </button>

          {categories.map((category) => {
            const active =
              selectedCategory.toLowerCase() === category.toLowerCase();
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  if (!active) {
                    setIsLoading(true);
                    setSelectedCategory(category);
                  }
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Catalog Grid */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          aria-label="Loading products"
        >
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-zinc-200 bg-white"
            >
              <div className="aspect-[4/3] w-full animate-pulse bg-zinc-200" />
              <div className="space-y-3 p-4">
                <div className="flex justify-between">
                  <div className="h-3 w-16 animate-pulse rounded bg-zinc-200" />
                  <div className="h-5 w-16 animate-pulse rounded-full bg-zinc-200" />
                </div>
                <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-200" />
                <div className="h-5 w-24 animate-pulse rounded bg-zinc-200" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-16 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-zinc-900">
            No matching products found
          </h2>
          <p className="mt-1.5 text-sm text-zinc-500">
            {hasActiveFilters
              ? "Try clearing or adjusting your search and filter criteria."
              : "Check back soon — new catalog items are being added."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Showing {products.length} {products.length === 1 ? "product" : "products"}
          </p>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
