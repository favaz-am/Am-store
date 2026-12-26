import { NextResponse, type NextRequest } from "next/server";
import {
  CheckoutError,
  decrementOrderInventory,
  prepareValidatedOrderItems,
  restoreOrderInventory,
} from "@/lib/checkout";
import { connectDB } from "@/lib/db";
import { buildWhatsAppOrderUrl, generateOrderNumber } from "@/lib/order-utils";
import { orderCreateSchema } from "@/lib/validations";
import { Order } from "@/models";

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await connectDB();

    const prepared = await prepareValidatedOrderItems(parsed.data.items);
    const orderNumber = generateOrderNumber();

    await decrementOrderInventory(prepared.items);

    let order;
    try {
      order = await Order.create({
        orderNumber,
        customer: parsed.data.customer,
        items: prepared.items,
        subtotal: prepared.subtotal,
        shippingFee: prepared.shippingFee,
        totalAmount: prepared.totalAmount,
        paymentMethod: "WHATSAPP",
        paymentStatus: "PENDING",
        status: "PENDING",
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
    } catch (createError) {
      await restoreOrderInventory(prepared.items);
      throw createError;
    }

    const whatsappUrl = buildWhatsAppOrderUrl({
      orderNumber: order.orderNumber,
      items: order.items,
      totalAmount: order.totalAmount,
      customer: order.customer,
      notes: order.notes,
    });

    return NextResponse.json(
      {
        orderNumber: order.orderNumber,
        whatsappUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    const message =
      error instanceof Error ? error.message : "Failed to create WhatsApp order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
