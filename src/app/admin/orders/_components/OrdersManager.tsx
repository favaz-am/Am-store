"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { OrderDetailModal } from "./OrderDetailModal";
import {
  formatCurrency,
  formatOrderDate,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
  ORDER_STATUS_OPTIONS,
  type OrderDTO,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "./types";

type StatusFilter = "ALL" | OrderStatus;
type PaymentMethodFilter = "ALL" | PaymentMethod;

export function OrdersManager() {
  const searchParams = useSearchParams();
  const initialStatusParam = searchParams.get("status");
  const initialStatus: StatusFilter = ORDER_STATUS_OPTIONS.includes(
    initialStatusParam as OrderStatus
  )
    ? (initialStatusParam as OrderStatus)
    : "ALL";
  const initialSearch = searchParams.get("search")?.trim() ?? "";

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethodFilter>("ALL");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});

  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);
  const [pendingCancelOrder, setPendingCancelOrder] = useState<OrderDTO | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = searchInput.trim();
      if (nextSearch !== debouncedSearch) {
        setIsLoading(true);
        setDebouncedSearch(nextSearch);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadOrders() {
      try {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (statusFilter !== "ALL") params.set("status", statusFilter);
        if (paymentFilter !== "ALL") params.set("paymentMethod", paymentFilter);

        const query = params.toString();
        const url = query ? `/api/admin/orders?${query}` : "/api/admin/orders";

        const response = await fetch(url, { signal: controller.signal });
        const data = (await response.json()) as {
          orders?: OrderDTO[];
          error?: string;
        };

        if (!response.ok || !data.orders) {
          setError(data.error ?? "Failed to load orders.");
          setIsLoading(false);
          return;
        }

        setError(null);
        setOrders(data.orders);
        setIsLoading(false);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError("Network error while loading orders.");
        setIsLoading(false);
      }
    }

    void loadOrders();
    return () => controller.abort();
  }, [debouncedSearch, statusFilter, paymentFilter]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  async function patchOrder(
    order: OrderDTO,
    payload: { status: OrderStatus; paymentStatus?: PaymentStatus },
    feedbackLabel: string
  ) {
    setSavingIds((prev) => ({ ...prev, [order._id]: true }));
    setError(null);

    try {
      const response = await fetch(`/api/admin/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        order?: OrderDTO;
        error?: string;
      };

      if (!response.ok || !data.order) {
        setError(data.error ?? "Failed to update order.");
        return;
      }

      const updated = data.order;
      setOrders((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setSelectedOrder((prev) =>
        prev && prev._id === updated._id ? updated : prev
      );
      setToast(feedbackLabel);
    } catch {
      setError("Network error while updating order.");
    } finally {
      setSavingIds((prev) => ({ ...prev, [order._id]: false }));
    }
  }

  function handleStatusSelect(order: OrderDTO, nextStatus: OrderStatus) {
    if (nextStatus === order.status) return;
    if (nextStatus === "CANCELLED") {
      setPendingCancelOrder(order);
      return;
    }
    void patchOrder(
      order,
      { status: nextStatus },
      `Order ${order.orderNumber} updated to ${nextStatus}.`
    );
  }

  async function handleConfirmCancel() {
    if (!pendingCancelOrder) return;
    const target = pendingCancelOrder;
    setPendingCancelOrder(null);
    await patchOrder(
      target,
      { status: "CANCELLED" },
      `Order ${target.orderNumber} cancelled.`
    );
  }

  function handlePaymentStatusChange(
    order: OrderDTO,
    nextPaymentStatus: PaymentStatus
  ) {
    if (nextPaymentStatus === order.paymentStatus) return;
    void patchOrder(
      order,
      { status: order.status, paymentStatus: nextPaymentStatus },
      `Order ${order.orderNumber} payment marked ${nextPaymentStatus}.`
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Orders Management
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Track Razorpay and WhatsApp orders, update fulfillment statuses, and inspect
          delivery details.
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:grid-cols-12">
        <div className="sm:col-span-6">
          <label htmlFor="orders-search" className="sr-only">
            Search orders
          </label>
          <input
            id="orders-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by Order #, customer name, or phone..."
            className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="orders-status-filter" className="sr-only">
            Filter by order status
          </label>
          <select
            id="orders-status-filter"
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value as StatusFilter;
              if (next !== statusFilter) {
                setIsLoading(true);
                setStatusFilter(next);
              }
            }}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
          >
            <option value="ALL">All Statuses</option>
            {ORDER_STATUS_OPTIONS.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                {statusOption}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="orders-payment-filter" className="sr-only">
            Filter by payment method
          </label>
          <select
            id="orders-payment-filter"
            value={paymentFilter}
            onChange={(e) => {
              const next = e.target.value as PaymentMethodFilter;
              if (next !== paymentFilter) {
                setIsLoading(true);
                setPaymentFilter(next);
              }
            }}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
          >
            <option value="ALL">All Payment Methods</option>
            <option value="RAZORPAY">RAZORPAY</option>
            <option value="WHATSAPP">WHATSAPP</option>
          </select>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-zinc-800">No orders found</p>
            <p className="mt-1 text-xs text-zinc-500">
              {debouncedSearch || statusFilter !== "ALL" || paymentFilter !== "ALL"
                ? "Try adjusting your search or filter selections."
                : "Customer orders will appear here once placed."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 bg-white">
                {orders.map((order) => {
                  const totalUnits = order.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                  );
                  const isRowSaving = Boolean(savingIds[order._id]);

                  return (
                    <tr
                      key={order._id}
                      onClick={() => setSelectedOrder(order)}
                      className="cursor-pointer transition hover:bg-zinc-50"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-zinc-900">
                        {order.orderNumber}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-600">
                        {formatOrderDate(order.createdAt)}
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-900">
                          {order.customer.name}
                        </p>
                        <p className="text-xs text-zinc-500">{order.customer.phone}</p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-700">
                        {totalUnits} {totalUnits === 1 ? "item" : "items"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-zinc-900">
                        {formatCurrency(order.totalAmount)}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700">
                            {order.paymentMethod}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getPaymentStatusBadgeClass(
                              order.paymentStatus
                            )}`}
                          >
                            {order.paymentStatus}
                          </span>
                        </div>
                      </td>

                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={order.status}
                          disabled={isRowSaving || order.status === "CANCELLED"}
                          onChange={(e) =>
                            handleStatusSelect(order, e.target.value as OrderStatus)
                          }
                          aria-label={`Order status for ${order.orderNumber}`}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none disabled:cursor-not-allowed disabled:opacity-70 ${getOrderStatusBadgeClass(
                            order.status
                          )}`}
                        >
                          {ORDER_STATUS_OPTIONS.map((statusOption) => (
                            <option
                              key={statusOption}
                              value={statusOption}
                              className="bg-white text-zinc-900"
                            >
                              {statusOption}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          isSaving={Boolean(savingIds[selectedOrder._id])}
          onClose={() => setSelectedOrder(null)}
          onPaymentStatusChange={handlePaymentStatusChange}
        />
      )}

      {/* Cancel Order Confirmation Modal */}
      {pendingCancelOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-order-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="cancel-order-title" className="text-lg font-semibold text-zinc-900">
              Cancel Order {pendingCancelOrder.orderNumber}?
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              Cancelling this order cannot be undone.{" "}
              {pendingCancelOrder.paymentMethod === "WHATSAPP" ||
              pendingCancelOrder.paymentStatus === "PAID"
                ? "Item quantities will be automatically restored to product stock."
                : "No stock was deducted for this unpaid order."}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingCancelOrder(null)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancel()}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
