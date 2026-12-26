import type { StockStatus } from "./types";

interface StockBadgeProps {
  stockStatus: StockStatus;
  stockCount?: number;
  className?: string;
}

export function StockBadge({ stockStatus, stockCount, className = "" }: StockBadgeProps) {
  if (stockStatus === "IN_STOCK") {
    return (
      <span
        className={`inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ${className}`}
      >
        In Stock
      </span>
    );
  }

  if (stockStatus === "LOW_STOCK") {
    const label =
      typeof stockCount === "number" && stockCount > 0
        ? `Only ${stockCount} left`
        : "Low Stock";
    return (
      <span
        className={`inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ${className}`}
      >
        {label}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ${className}`}
    >
      Out of Stock
    </span>
  );
}
