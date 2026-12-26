import { NextResponse, type NextRequest } from "next/server";
import Razorpay from "razorpay";
import { CheckoutError, prepareValidatedOrderItems } from "@/lib/checkout";
import { connectDB } from "@/lib/db";
import { generateOrderNumber } from "@/lib/order-utils";
import { orderCreateSchema } from "@/lib/validations";
import { Order } from "@/models";

export async function POST(request: NextRequest) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const publicKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || keyId;

    if (!keyId || !keySecret || !publicKeyId) {
      return NextResponse.json(
        { error: "Razorpay credentials are not configured." },
        { status: 500 }
      );
    }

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
    const amountInPaise = Math.round(prepared.totalAmount * 100);

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const rzpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: orderNumber,
    });

    await Order.create({
      orderNumber,
      customer: parsed.data.customer,
      items: prepared.items,
      subtotal: prepared.subtotal,
      shippingFee: prepared.shippingFee,
      totalAmount: prepared.totalAmount,
      paymentMethod: "RAZORPAY",
      paymentStatus: "PENDING",
      status: "PENDING",
      razorpayOrderId: rzpOrder.id,
      ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
    });

    return NextResponse.json(
      {
        orderNumber,
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: publicKeyId,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    const message =
      error instanceof Error ? error.message : "Failed to initialize Razorpay order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
