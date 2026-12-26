import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import {
  Order,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  type OrderStatus,
  type PaymentMethod,
} from "@/models";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status")?.trim() ?? "";
    const paymentMethod = searchParams.get("paymentMethod")?.trim() ?? "";
    const search = searchParams.get("search")?.trim() ?? "";

    const filter: Record<string, unknown> = {};

    if (status && ORDER_STATUSES.includes(status as OrderStatus)) {
      filter.status = status;
    }

    if (paymentMethod && PAYMENT_METHODS.includes(paymentMethod as PaymentMethod)) {
      filter.paymentMethod = paymentMethod;
    }

    if (search) {
      const regex = new RegExp(escapeRegExp(search), "i");
      filter.$or = [
        { orderNumber: regex },
        { "customer.name": regex },
        { "customer.phone": regex },
      ];
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ orders }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load orders.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
