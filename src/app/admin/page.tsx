import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { LogoutButton } from "./_components/LogoutButton";

async function AdminDashboardContent() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <div className="mx-auto max-w-3xl rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            am-store Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Protected admin area placeholder.
          </p>
        </div>
        <LogoutButton />
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg bg-zinc-50 p-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Name
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900">{session.name}</dd>
        </div>
        <div className="rounded-lg bg-zinc-50 p-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Email
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900">{session.email}</dd>
        </div>
        <div className="rounded-lg bg-zinc-50 p-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Role
          </dt>
          <dd className="mt-1 text-sm font-medium text-zinc-900">{session.role}</dd>
        </div>
        <div className="rounded-lg bg-zinc-50 p-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            User ID
          </dt>
          <dd className="mt-1 font-mono text-xs text-zinc-700">{session.userId}</dd>
        </div>
      </dl>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-12">
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500 shadow-sm">
            Loading admin session...
          </div>
        }
      >
        <AdminDashboardContent />
      </Suspense>
    </main>
  );
}
