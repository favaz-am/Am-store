import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Navbar } from "@/components/storefront/Navbar";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductGallery } from "@/components/storefront/ProductGallery";
import { ProductPurchasePanel } from "@/components/storefront/ProductPurchasePanel";
import { StockBadge } from "@/components/storefront/StockBadge";
import {
  formatCurrency,
  getDiscountPercentage,
  type StorefrontProduct,
} from "@/components/storefront/types";
import { connectDB } from "@/lib/db";
import { Product, type IProduct } from "@/models";
import type { Types } from "mongoose";

type LeanProduct = IProduct & { _id: Types.ObjectId };

function serializeProduct(doc: LeanProduct): StorefrontProduct {
  return {
    _id: doc._id.toString(),
    title: doc.title,
    slug: doc.slug,
    sku: doc.sku,
    description: doc.description,
    category: doc.category,
    price: doc.price,
    ...(typeof doc.compareAtPrice === "number"
      ? { compareAtPrice: doc.compareAtPrice }
      : {}),
    images: doc.images.map((img) => ({
      url: img.url,
      publicId: img.publicId,
      alt: img.alt ?? "",
    })),
    stockCount: doc.stockCount,
    lowStockThreshold: doc.lowStockThreshold,
    stockStatus: doc.stockStatus,
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    isActive: doc.isActive,
  };
}

async function ProductDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ slug: string }>;
}) {
  await connection();

  const { slug } = await paramsPromise;
  const normalizedSlug = slug.trim().toLowerCase();

  await connectDB();

  const rawProduct = await Product.findOne({
    slug: normalizedSlug,
    isActive: true,
  }).lean<LeanProduct | null>();

  if (!rawProduct) {
    notFound();
  }

  const rawRelated = await Product.find({
    isActive: true,
    category: rawProduct.category,
    _id: { $ne: rawProduct._id },
  })
    .sort({ createdAt: -1 })
    .limit(4)
    .lean<LeanProduct[]>();

  const product = serializeProduct(rawProduct);
  const relatedProducts = rawRelated.map(serializeProduct);
  const discountPct = getDiscountPercentage(product.price, product.compareAtPrice);

  return (
    <div className="space-y-14">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
        <Link href="/" className="hover:text-zinc-900">
          Shop
        </Link>
        <span aria-hidden="true">/</span>
        <span>{product.category}</span>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-zinc-900">{product.title}</span>
      </nav>

      {/* Main Product Section */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <ProductGallery images={product.images} title={product.title} />
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {product.category}
              </span>
              <StockBadge
                stockStatus={product.stockStatus}
                stockCount={product.stockCount}
              />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
              {product.title}
            </h1>

            <p className="font-mono text-xs text-zinc-500">SKU: {product.sku}</p>
          </div>

          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-bold text-zinc-900">
              {formatCurrency(product.price)}
            </span>
            {discountPct !== null && product.compareAtPrice != null && (
              <>
                <span className="text-lg text-zinc-400 line-through">
                  {formatCurrency(product.compareAtPrice)}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  Save {discountPct}%
                </span>
              </>
            )}
          </div>

          <div className="prose prose-sm max-w-none text-zinc-600">
            <p className="whitespace-pre-line leading-relaxed">{product.description}</p>
          </div>

          {product.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {product.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <ProductPurchasePanel
            productId={product._id}
            slug={product.slug}
            title={product.title}
            sku={product.sku}
            price={product.price}
            imageUrl={product.images[0]?.url ?? ""}
            stockCount={product.stockCount}
            stockStatus={product.stockStatus}
          />
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-6 border-t border-zinc-200 pt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight text-zinc-900">
              Related Products
            </h2>
            <Link
              href="/"
              className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
            >
              View all →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((related) => (
              <ProductCard key={related._id} product={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ProductDetailSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      <div className="aspect-square animate-pulse rounded-2xl bg-zinc-200 lg:col-span-6" />
      <div className="space-y-4 lg:col-span-6">
        <div className="h-4 w-32 animate-pulse rounded bg-zinc-200" />
        <div className="h-8 w-3/4 animate-pulse rounded bg-zinc-200" />
        <div className="h-7 w-28 animate-pulse rounded bg-zinc-200" />
        <div className="h-24 w-full animate-pulse rounded bg-zinc-200" />
        <div className="h-12 w-full animate-pulse rounded-xl bg-zinc-200" />
      </div>
    </div>
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={<ProductDetailSkeleton />}>
          <ProductDetailContent paramsPromise={params} />
        </Suspense>
      </main>
    </div>
  );
}
