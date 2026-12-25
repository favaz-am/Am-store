export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface ProductImageDTO {
  url: string;
  publicId: string;
  alt: string;
}

export interface ProductDTO {
  _id: string;
  title: string;
  slug: string;
  sku: string;
  description: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  images: ProductImageDTO[];
  stockCount: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  tags: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
