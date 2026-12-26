export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface StorefrontProductImage {
  url: string;
  publicId: string;
  alt: string;
}

export interface StorefrontProduct {
  _id: string;
  title: string;
  slug: string;
  sku: string;
  description: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  images: StorefrontProductImage[];
  stockCount: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  tags: string[];
  isActive: boolean;
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function getDiscountPercentage(
  price: number,
  compareAtPrice?: number
): number | null {
  if (typeof compareAtPrice !== "number" || compareAtPrice <= price || compareAtPrice <= 0) {
    return null;
  }
  const pct = Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
  return pct > 0 ? pct : null;
}
