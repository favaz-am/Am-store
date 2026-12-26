import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Navbar } from "@/components/storefront/Navbar";
import { formatCurrency } from "@/components/storefront/types";
import { connectDB } from "@/lib/db";
import { buildWhatsAppOrderUrl } from "@/lib/order-utils";
import { Order, type IOrder, type OrderStatus, type PaymentStatus } from "@/models";

function getOrderStatusStyle(status: OrderStatus): string {
  switch (status) {
    case "CONFIRMED":
    case "DELIVERED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "SHIPPED":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "CANCELLED":
      return "border-red-200 bg-red-50 text-red-700";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

function getPaymentStatusStyle(status: PaymentStatus): string {
  switch (status) {
    case "PAID":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "FAILED":
      return "border-red-200 bg-red-50 text-red-700";
    case "REFUNDED":
      return "border-zinc-300 bg-zinc-100 text-zinc-700";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

async function OrderConfirmationContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ orderNumber: string }>;
}) {
  await connection();

  const { orderNumber } = await paramsPromise;
  const normalizedOrderNumber = decodeURIComponent(orderNumber).trim();

  await connectDB();

  const order = await Order.findOne({
    orderNumber: normalizedOrderNumber,
  }).lean<IOrder | null>();

  if (!order) {
    notFound();
  }

  const whatsappUrl =
    order.paymentMethod === "WHATSAPP"
      ? buildWhatsAppOrderUrl({
          orderNumber: order.orderNumber,
          items: order.items,
          totalAmount: order.totalAmount,
          customer: order.customer,
          notes: order.notes,
        })
      : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Status Banner */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {order.paymentMethod === "WHATSAPP"
                ? "Order Created"
                : order.paymentStatus === "PAID"
                  ? "Payment Confirmed"
                  : "Order Received"}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
              Thank you, {order.customer.name}!
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Order Number:{" "}
              <span className="font-mono font-semibold text-zinc-900">
                {order.orderNumber}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getOrderStatusStyle(
                order.status
              )}`}
            >
              Order: {order.status}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getPaymentStatusStyle(
                order.paymentStatus
              )}`}
            >
              Payment: {order.paymentStatus}
            </span>
          </div>
        </div>

        {whatsappUrl && (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-sm text-emerald-900">
              Your WhatsApp order has been saved. If WhatsApp didn&apos;t open
              automatically, click below to send your order details:
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Send Order on WhatsApp
            </a>
          </div>
        )}
      </section>

      {/* Items */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">Order Items</h2>
        <ul className="mt-4 divide-y divide-zinc-200">
          {order.items.map((item, idx) => (
            <li key={`${item.sku}-${idx}`} className="flex items-center gap-4 py-3.5">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.title}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-900">
                  {item.title}
                </p>
                <p className="text-xs text-zinc-500">
                  SKU: {item.sku} · Qty {item.quantity} × {formatCurrency(item.price)}
                </p>
              </div>
              <span className="text-sm font-semibold text-zinc-900">
                {formatCurrency(item.price * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2 border-t border-zinc-200 pt-4 text-sm">
          <div className="flex justify-between text-zinc-600">
            <dt>Subtotal</dt>
            <dd>{formatCurrency(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-zinc-600">
            <dt>Shipping</dt>
            <dd className="font-medium text-emerald-700">
              {order.shippingFee === 0 ? "Free" : formatCurrency(order.shippingFee)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-bold text-zinc-900">
            <dt>Total</dt>
            <dd>{formatCurrency(order.totalAmount)}</dd>
          </div>
        </dl>
      </section>

      {/* Shipping & Payment Details */}
      <section className="grid grid-cols-1 gap-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:grid-cols-2">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
            Delivery Address
          </h2>
          <div className="mt-2 space-y-1 text-sm text-zinc-700">
            <p className="font-medium text-zinc-900">{order.customer.name}</p>
            <p>{order.customer.phone}</p>
            {order.customer.email && <p>{order.customer.email}</p>}
            <p>{order.customer.addressLine1}</p>
            <p>
              {order.customer.city}, {order.customer.state} — {order.customer.postalCode}
            </p>
            {order.notes && (
              <p className="pt-1 text-xs text-zinc-500">Notes: {order.notes}</p>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
            Payment Summary
          </h2>
          <div className="mt-2 space-y-1 text-sm text-zinc-700">
            <p>
              Method: <span className="font-medium text-zinc-900">{order.paymentMethod}</span>
            </p>
            <p>
              Status: <span className="font-medium text-zinc-900">{order.paymentStatus}</span>
            </p>
            {order.razorpayPaymentId && (
              <p className="font-mono text-xs text-zinc-500">
                Payment ID: {order.razorpayPaymentId}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="flex justify-center pt-2">
        <Link
          href="/"
          className="rounded-xl bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

function OrderConfirmationSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="h-40 animate-pulse rounded-2xl bg-zinc-200" />
      <div className="h-64 animate-pulse rounded-2xl bg-zinc-200" />
    </div>
  );
}

export default function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={<OrderConfirmationSkeleton />}>
          <OrderConfirmationContent paramsPromise={params} />
        </Suspense>
      </main>
    </div>
  );
}
