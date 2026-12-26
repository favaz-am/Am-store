"use client";

import Image from "next/image";
import {
  buildCustomerWhatsAppUrl,
  formatCurrency,
  formatOrderDate,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
  PAYMENT_STATUS_OPTIONS,
  type OrderDTO,
  type PaymentStatus,
} from "./types";

interface OrderDetailModalProps {
  order: OrderDTO;
  isSaving: boolean;
  onClose: () => void;
  onPaymentStatusChange: (order: OrderDTO, nextPaymentStatus: PaymentStatus) => void;
}

export function OrderDetailModal({
  order,
  isSaving,
  onClose,
  onPaymentStatusChange,
}: OrderDetailModalProps) {
  const whatsappHref = buildCustomerWhatsAppUrl(order);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Order Details
            </p>
            <h2
              id="order-detail-title"
              className="mt-0.5 font-mono text-lg font-semibold text-zinc-900"
            >
              {order.orderNumber}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Placed on {formatOrderDate(order.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            Close
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Status & Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getOrderStatusBadgeClass(
                  order.status
                )}`}
              >
                Status: {order.status}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPaymentStatusBadgeClass(
                  order.paymentStatus
                )}`}
              >
                {order.paymentMethod} · {order.paymentStatus}
              </span>
            </div>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              Message Customer on WhatsApp
            </a>
          </div>

          {/* Payment Status Control */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-4">
            <div>
              <p className="text-sm font-medium text-zinc-900">Payment Status</p>
              <p className="text-xs text-zinc-500">
                Update payment state (e.g., mark WhatsApp order as PAID).
              </p>
            </div>
            <select
              value={order.paymentStatus}
              disabled={isSaving}
              onChange={(e) =>
                onPaymentStatusChange(order, e.target.value as PaymentStatus)
              }
              aria-label="Update payment status"
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-50"
            >
              {PAYMENT_STATUS_OPTIONS.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>
          </div>

          {/* Customer & Shipping */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Customer &amp; Shipping Address
              </h3>
              <div className="mt-2.5 space-y-1 text-sm text-zinc-700">
                <p className="font-semibold text-zinc-900">{order.customer.name}</p>
                <p>{order.customer.phone}</p>
                {order.customer.email && <p>{order.customer.email}</p>}
                <p className="pt-1">{order.customer.addressLine1}</p>
                <p>
                  {order.customer.city}, {order.customer.state} —{" "}
                  {order.customer.postalCode}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Payment &amp; Notes
              </h3>
              <div className="mt-2.5 space-y-1.5 text-sm text-zinc-700">
                <p>
                  Method:{" "}
                  <span className="font-medium text-zinc-900">
                    {order.paymentMethod}
                  </span>
                </p>
                {order.razorpayOrderId && (
                  <p className="break-all font-mono text-xs text-zinc-600">
                    RZP Order: {order.razorpayOrderId}
                  </p>
                )}
                {order.razorpayPaymentId && (
                  <p className="break-all font-mono text-xs text-zinc-600">
                    RZP Payment: {order.razorpayPaymentId}
                  </p>
                )}
                {order.notes ? (
                  <div className="pt-2">
                    <p className="text-xs font-medium text-zinc-500">Customer Notes</p>
                    <p className="mt-0.5 rounded-lg bg-zinc-50 p-2 text-xs text-zinc-700">
                      {order.notes}
                    </p>
                  </div>
                ) : (
                  <p className="pt-1 text-xs text-zinc-400">No delivery notes.</p>
                )}
              </div>
            </div>
          </div>

          {/* Items */}
          <div className="rounded-xl border border-zinc-200 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Items ({order.items.length})
            </h3>
            <ul className="mt-3 divide-y divide-zinc-200">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.sku}-${idx}`}
                  className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0"
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={item.title}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">
                      {item.title}
                    </p>
                    <p className="font-mono text-xs text-zinc-500">
                      SKU: {item.sku} · Qty {item.quantity} × {formatCurrency(item.price)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-zinc-900">
                    {formatCurrency(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-1.5 border-t border-zinc-200 pt-3 text-sm">
              <div className="flex justify-between text-zinc-600">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-zinc-600">
                <dt>Shipping</dt>
                <dd>
                  {order.shippingFee === 0
                    ? "Free"
                    : formatCurrency(order.shippingFee)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold text-zinc-900">
                <dt>Total Amount</dt>
                <dd>{formatCurrency(order.totalAmount)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
