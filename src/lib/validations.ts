import { z } from "zod";

export const PAYMENT_METHOD_VALUES = ["RAZORPAY", "WHATSAPP"] as const;
export const PAYMENT_STATUS_VALUES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
export const ORDER_STATUS_VALUES = [
  "PENDING",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const productImageSchema = z.object({
  url: z.string().trim().url("A valid image URL is required."),
  publicId: z.string().trim().min(1, "Image publicId is required."),
  alt: z.string().trim().optional().default(""),
});

const productBaseFields = {
  title: z.string().trim().min(1, "Product title is required."),
  slug: z.string().trim().toLowerCase().min(1, "Slug cannot be empty.").optional(),
  sku: z.string().trim().toUpperCase().min(1, "SKU is required."),
  description: z.string().trim().min(1, "Product description is required."),
  category: z.string().trim().min(1, "Category is required."),
  price: z.number().min(0, "Price must be 0 or greater."),
  compareAtPrice: z.number().min(0, "Compare-at price must be 0 or greater.").nullable().optional(),
  images: z.array(productImageSchema).min(1, "At least one product image is required."),
  stockCount: z.number().int("Stock count must be an integer.").min(0, "Stock count must be 0 or greater."),
  lowStockThreshold: z
    .number()
    .int("Low stock threshold must be an integer.")
    .min(0, "Low stock threshold must be 0 or greater."),
  tags: z.array(z.string().trim().min(1)),
  isActive: z.boolean(),
};

export const productCreateSchema = z.object({
  ...productBaseFields,
  lowStockThreshold: productBaseFields.lowStockThreshold.default(5),
  tags: productBaseFields.tags.default([]),
  isActive: productBaseFields.isActive.default(true),
});

export const productUpdateSchema = z.object(productBaseFields).partial();

export const orderCreateSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(1, "Customer name is required."),
    phone: z.string().trim().min(6, "Valid phone number is required."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Please enter a valid email address.")
      .optional()
      .or(z.literal("").transform(() => undefined)),
    addressLine1: z.string().trim().min(1, "Address is required."),
    city: z.string().trim().min(1, "City is required."),
    state: z.string().trim().min(1, "State is required."),
    postalCode: z.string().trim().min(3, "Postal code is required."),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1, "Product ID is required."),
        quantity: z.number().int("Quantity must be an integer.").min(1, "Quantity must be at least 1."),
      })
    )
    .min(1, "At least one item is required."),
  paymentMethod: z.enum(PAYMENT_METHOD_VALUES),
  notes: z.string().trim().optional(),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(ORDER_STATUS_VALUES),
  paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type ProductImageInput = z.infer<typeof productImageSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type OrderStatusUpdateInput = z.infer<typeof orderStatusUpdateSchema>;
