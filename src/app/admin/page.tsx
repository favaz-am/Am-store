import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Product } from "@/models";

async function AdminOverviewContent() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  await connectDB();

  const [totalProducts, lowStockCount, outOfStockCount] = await Promise.all([
    Product.countDocuments({}),
    Product.countDocuments({ stockStatus: "LOW_STOCK" }),
    Product.countDocuments({ stockStatus: "OUT_OF_STOCK" }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Inventory Overview
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Signed in as <span className="font-medium text-zinc-800">{session.name}</span>{" "}
            ({session.role})
          </p>
        </div>
        <Link
          href="/admin/products"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          Manage Products
        </Link>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
          Session Details
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-zinc-50 p-4">
            <dt className="text-xs font-medium text-zinc-500">Email</dt>
            <dd className="mt-1 text-sm font-medium text-zinc-900">{session.email}</dd>
          </div>
          <div className="rounded-lg bg-zinc-50 p-4">
            <dt className="text-xs font-medium text-zinc-500">Role</dt>
            <dd className="mt-1 text-sm font-medium text-zinc-900">{session.role}</dd>
          </div>
          <div className="rounded-lg bg-zinc-50 p-4">
            <dt className="text-xs font-medium text-zinc-500">User ID</dt>
            <dd className="mt-1 truncate font-mono text-xs text-zinc-700">{session.userId}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500 shadow-sm">
          Loading inventory overview...
        </div>
      }
    >
      <AdminOverviewContent />
    </Suspense>
  );
}
