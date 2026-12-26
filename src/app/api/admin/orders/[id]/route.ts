import mongoose from "mongoose";
import { NextResponse, type NextRequest } from "next/server";
import { restoreOrderInventory } from "@/lib/checkout";
import { connectDB } from "@/lib/db";
import { orderStatusUpdateSchema } from "@/lib/validations";
import { Order } from "@/models";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
    }

    await connectDB();
    const order = await Order.findById(id).lean();
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json({ order }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = orderStatusUpdateSchema.safeParse(body);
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

    const order = await Order.findById(id);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const previousStatus = order.status;
    const nextStatus = parsed.data.status;

    if (previousStatus === "CANCELLED" && nextStatus !== "CANCELLED") {
      return NextResponse.json(
        {
          error:
            "Cancelled orders cannot be reopened or moved back to an active status.",
        },
        { status: 400 }
      );
    }

    const shouldRestoreStock =
      previousStatus !== "CANCELLED" &&
      nextStatus === "CANCELLED" &&
      (order.paymentMethod === "WHATSAPP" || order.paymentStatus === "PAID");

    if (shouldRestoreStock) {
      await restoreOrderInventory(order.items);
    }

    order.status = nextStatus;
    if (parsed.data.paymentStatus !== undefined) {
      order.paymentStatus = parsed.data.paymentStatus;
    }

    await order.save();

    return NextResponse.json({ order }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
