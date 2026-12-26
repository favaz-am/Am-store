import mongoose, { type Types } from "mongoose";
import { Product, type IOrderItem } from "@/models";

export class CheckoutError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "CheckoutError";
    this.status = status;
  }
}

export interface RequestedOrderItem {
  productId: string;
  quantity: number;
}

export interface PreparedOrderTotals {
  items: IOrderItem[];
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
}

export async function prepareValidatedOrderItems(
  requestedItems: RequestedOrderItem[]
): Promise<PreparedOrderTotals> {
  const aggregatedQuantities = new Map<string, number>();

  for (const entry of requestedItems) {
    const id = entry.productId.trim();
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new CheckoutError(`Invalid product ID: ${id}`, 400);
    }
    const prev = aggregatedQuantities.get(id) ?? 0;
    aggregatedQuantities.set(id, prev + entry.quantity);
  }

  const productIds = Array.from(aggregatedQuantities.keys());
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const validatedItems: IOrderItem[] = [];
  let subtotal = 0;

  for (const [productId, quantity] of aggregatedQuantities.entries()) {
    const product = productMap.get(productId);
    if (!product || !product.isActive) {
      throw new CheckoutError("One or more selected products are unavailable.", 400);
    }

    if (product.stockCount < quantity) {
      throw new CheckoutError(
        `Insufficient stock for "${product.title}". Available: ${product.stockCount}.`,
        409
      );
    }

    validatedItems.push({
      productId: product._id as Types.ObjectId,
      title: product.title,
      sku: product.sku,
      price: product.price,
      quantity,
      imageUrl: product.images[0]?.url ?? "",
    });

    subtotal += product.price * quantity;
  }

  const shippingFee = 0;
  const totalAmount = subtotal + shippingFee;

  if (totalAmount <= 0) {
    throw new CheckoutError("Order total must be greater than zero.", 400);
  }

  return {
    items: validatedItems,
    subtotal,
    shippingFee,
    totalAmount,
  };
}

export async function restoreOrderInventory(items: IOrderItem[]): Promise<void> {
  for (const item of items) {
    const updated = await Product.findByIdAndUpdate(
      item.productId,
      { $inc: { stockCount: item.quantity } },
      { new: true }
    );
    if (updated) {
      await updated.save();
    }
  }
}

export async function decrementOrderInventory(items: IOrderItem[]): Promise<void> {
  const decremented: IOrderItem[] = [];

  try {
    for (const item of items) {
      const updated = await Product.findOneAndUpdate(
        {
          _id: item.productId,
          isActive: true,
          stockCount: { $gte: item.quantity },
        },
        { $inc: { stockCount: -item.quantity } },
        { new: true }
      );

      if (!updated) {
        throw new CheckoutError(
          `Insufficient stock for "${item.title}".`,
          409
        );
      }

      // Trigger pre('validate') hook to recalculate stockStatus
      await updated.save();
      decremented.push(item);
    }
  } catch (error) {
    if (decremented.length > 0) {
      await restoreOrderInventory(decremented);
    }
    throw error;
  }
}
