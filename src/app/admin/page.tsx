import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Order, Product, type IOrder, type IProduct } from "@/models";
import type { Types } from "mongoose";
import {
  formatCurrency,
  getOrderStatusBadgeClass,
} from "./orders/_components/types";

type LeanRecentOrder = Pick<
  IOrder,
  "orderNumber" | "customer" | "totalAmount" | "status" | "paymentMethod" | "createdAt"
> & { _id: Types.ObjectId };

type LeanStockAlertProduct = Pick<
  IProduct,
  "title" | "sku" | "stockCount" | "stockStatus" | "lowStockThreshold"
> & { _id: Types.ObjectId };

async function AdminOverviewContent() {
  await connection();

  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  await connectDB();

  const [
    revenueAgg,
    totalOrders,
    pendingOrders,
    totalProducts,
    lowStockCount,
    outOfStockCount,
    recentOrders,
    stockAlerts,
  ] = await Promise.all([
    Order.aggregate<{ _id: null; totalRevenue: number }>([
      {
        $match: {
          status: { $ne: "CANCELLED" },
          $or: [{ paymentStatus: "PAID" }, { status: "DELIVERED" }],
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
        },
      },
    ]),
    Order.countDocuments({}),
    Order.countDocuments({ status: "PENDING" }),
    Product.countDocuments({}),
    Product.countDocuments({ stockStatus: "LOW_STOCK" }),
    Product.countDocuments({ stockStatus: "OUT_OF_STOCK" }),
    Order.find({})
      .select("orderNumber customer totalAmount status paymentMethod createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean<LeanRecentOrder[]>(),
    Product.find({ stockStatus: { $in: ["LOW_STOCK", "OUT_OF_STOCK"] } })
      .select("title sku stockCount stockStatus lowStockThreshold")
      .sort({ stockCount: 1, updatedAt: -1 })
      .limit(5)
      .lean<LeanStockAlertProduct[]>(),
  ]);

  const totalRevenue = revenueAgg[0]?.totalRevenue ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Store Overview
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Signed in as{" "}
            <span className="font-medium text-zinc-800">{session.name}</span> (
            {session.role})
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/orders"
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
          >
            View Orders
          </Link>
          <Link
            href="/admin/products"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
          >
            Manage Products
          </Link>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-6 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
            Total Revenue
          </p>
          <p className="mt-3 text-3xl font-semibold text-emerald-950">
            {formatCurrency(totalRevenue)}
          </p>
          <p className="mt-2 text-xs text-emerald-700">
            Paid or delivered non-cancelled orders
          </p>
        </div>

        <Link
          href="/admin/orders"
          className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-300"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Total Orders
          </p>
          <p className="mt-3 text-3xl font-semibold text-zinc-900">{totalOrders}</p>
          <p className="mt-2 text-xs text-zinc-500">All Razorpay &amp; WhatsApp orders</p>
        </Link>

        <Link
          href="/admin/orders?status=PENDING"
          className="rounded-xl border border-blue-200 bg-blue-50/50 p-6 shadow-sm transition hover:border-blue-300"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-blue-700">
            Pending Orders
          </p>
          <p className="mt-3 text-3xl font-semibold text-blue-950">{pendingOrders}</p>
          <p className="mt-2 text-xs text-blue-700">Awaiting confirmation</p>
        </Link>

        <Link
          href="/admin/products"
          className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-300"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Total Products
          </p>
          <p className="mt-3 text-3xl font-semibold text-zinc-900">{totalProducts}</p>
          <p className="mt-2 text-xs text-zinc-500">All catalog items</p>
        </Link>

        <Link
          href="/admin/products?stockStatus=LOW_STOCK"
          className="rounded-xl border border-amber-200 bg-amber-50/60 p-6 shadow-sm transition hover:border-amber-300"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-amber-700">
            Low Stock
          </p>
          <p className="mt-3 text-3xl font-semibold text-amber-900">{lowStockCount}</p>
          <p className="mt-2 text-xs text-amber-700">At or below threshold</p>
        </Link>

        <Link
          href="/admin/products?stockStatus=OUT_OF_STOCK"
          className="rounded-xl border border-red-200 bg-red-50/60 p-6 shadow-sm transition hover:border-red-300"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-red-700">
            Out of Stock
          </p>
          <p className="mt-3 text-3xl font-semibold text-red-900">{outOfStockCount}</p>
          <p className="mt-2 text-xs text-red-700">Needs immediate restock</p>
        </Link>
      </section>

      {/* Two Compact Summary Panels */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Orders */}
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
            <h2 className="text-base font-semibold text-zinc-900">Recent Orders</h2>
            <Link
              href="/admin/orders"
              className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
            >
              View all →
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No orders placed yet.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {recentOrders.map((order) => (
                <li
                  key={order._id.toString()}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-4 last:pb-0"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/admin/orders?search=${encodeURIComponent(order.orderNumber)}`}
                      className="font-mono text-xs font-semibold text-zinc-900 hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="truncate text-xs text-zinc-500">
                      {order.customer.name} · {order.paymentMethod}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-zinc-900">
                      {formatCurrency(order.totalAmount)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getOrderStatusBadgeClass(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Low / Out of Stock Alerts */}
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
            <h2 className="text-base font-semibold text-zinc-900">
              Low / Out of Stock Alerts
            </h2>
            <Link
              href="/admin/products"
              className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
            >
              Manage inventory →
            </Link>
          </div>

          {stockAlerts.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              All products are sufficiently stocked.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {stockAlerts.map((item) => {
                const isOut = item.stockStatus === "OUT_OF_STOCK";
                return (
                  <li
                    key={item._id.toString()}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-4 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900">
                        {item.title}
                      </p>
                      <p className="font-mono text-xs text-zinc-500">
                        SKU: {item.sku} · Threshold: {item.lowStockThreshold}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold text-zinc-700">
                        {item.stockCount} left
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          isOut
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {isOut ? "Out of Stock" : "Low Stock"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500 shadow-sm">
          Loading store overview...
        </div>
      }
    >
      <AdminOverviewContent />
    </Suspense>
  );
}
