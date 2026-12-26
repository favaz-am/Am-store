import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { CheckoutError, decrementOrderInventory } from "@/lib/checkout";
import { connectDB } from "@/lib/db";
import { Order } from "@/models";

const verifyPaymentSchema = z.object({
  orderNumber: z.string().trim().min(1, "Order number is required."),
  razorpay_order_id: z.string().trim().min(1, "Razorpay order ID is required."),
  razorpay_payment_id: z.string().trim().min(1, "Razorpay payment ID is required."),
  razorpay_signature: z.string().trim().min(1, "Razorpay signature is required."),
});

function verifySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string,
  secret: string
): boolean {
  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedHex, "utf8");
  const receivedBuffer = Buffer.from(signature, "utf8");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export async function POST(request: NextRequest) {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return NextResponse.json(
        { error: "Razorpay secret is not configured." },
        { status: 500 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = verifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      orderNumber,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = parsed.data;

    const isSignatureValid = verifySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      keySecret
    );

    if (!isSignatureValid) {
      return NextResponse.json(
        { error: "Invalid Razorpay payment signature." },
        { status: 400 }
      );
    }

    await connectDB();

    const existingOrder = await Order.findOne({
      orderNumber,
      razorpayOrderId: razorpay_order_id,
    });

    if (!existingOrder) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (existingOrder.paymentStatus === "PAID") {
      return NextResponse.json(
        { ok: true, orderNumber: existingOrder.orderNumber },
        { status: 200 }
      );
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: existingOrder._id,
        paymentStatus: { $ne: "PAID" },
      },
      {
        $set: {
          paymentStatus: "PAID",
          status: "CONFIRMED",
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
        },
      },
      { new: true }
    );

    if (!updatedOrder) {
      return NextResponse.json(
        { ok: true, orderNumber: existingOrder.orderNumber },
        { status: 200 }
      );
    }

    try {
      await decrementOrderInventory(updatedOrder.items);
    } catch (error) {
      // Revert order payment confirmation if stock became unavailable concurrently
      await Order.findByIdAndUpdate(updatedOrder._id, {
        $set: {
          paymentStatus: "FAILED",
          status: "CANCELLED",
        },
      });
      throw error;
    }

    return NextResponse.json(
      { ok: true, orderNumber: updatedOrder.orderNumber },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    const message =
      error instanceof Error ? error.message : "Failed to verify payment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
