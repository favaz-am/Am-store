import Image from "next/image";
import Link from "next/link";
import { StockBadge } from "./StockBadge";
import {
  formatCurrency,
  getDiscountPercentage,
  type StorefrontProduct,
} from "./types";

interface ProductCardProps {
  product: StorefrontProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const primaryImage = product.images[0];
  const discountPct = getDiscountPercentage(product.price, product.compareAtPrice);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
        {primaryImage ? (
          <Image
            src={primaryImage.url}
            alt={primaryImage.alt || product.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
            No image
          </div>
        )}

        {discountPct !== null && (
          <span className="absolute left-3 top-3 rounded-full bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
            {discountPct}% OFF
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {product.category}
            </span>
            <StockBadge
              stockStatus={product.stockStatus}
              stockCount={product.stockCount}
            />
          </div>

          <h2 className="mt-2 line-clamp-2 text-base font-semibold text-zinc-900 transition group-hover:text-zinc-700">
            {product.title}
          </h2>
        </div>

        <div className="mt-4 flex items-baseline gap-2">
          <span className="text-lg font-bold text-zinc-900">
            {formatCurrency(product.price)}
          </span>
          {discountPct !== null && product.compareAtPrice != null && (
            <span className="text-sm text-zinc-400 line-through">
              {formatCurrency(product.compareAtPrice)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
