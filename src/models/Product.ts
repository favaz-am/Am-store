import { model, models, Schema, type HydratedDocument, type Model } from "mongoose";

export const STOCK_STATUSES = ["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export interface IProductImage {
  url: string;
  publicId: string;
  alt: string;
}

export interface IProduct {
  title: string;
  slug: string;
  sku: string;
  description: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  images: IProductImage[];
  stockCount: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  tags: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type ProductDocument = HydratedDocument<IProduct>;

const productImageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, required: true, trim: true },
    alt: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    images: {
      type: [productImageSchema],
      required: true,
      validate: {
        validator: (value: IProductImage[]) => Array.isArray(value) && value.length > 0,
        message: "At least one product image is required.",
      },
    },
    stockCount: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    stockStatus: {
      type: String,
      enum: STOCK_STATUSES,
      required: true,
      default: "IN_STOCK",
    },
    tags: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
  }
);

productSchema.pre("validate", function () {
  const stockCount = this.stockCount ?? 0;
  const threshold = this.lowStockThreshold ?? 5;

  if (stockCount <= 0) {
    this.stockStatus = "OUT_OF_STOCK";
  } else if (stockCount <= threshold) {
    this.stockStatus = "LOW_STOCK";
  } else {
    this.stockStatus = "IN_STOCK";
  }
});

productSchema.index({ title: "text", description: "text", tags: "text" });

export const Product: Model<IProduct> =
  (models.Product as Model<IProduct>) || model<IProduct>("Product", productSchema);
