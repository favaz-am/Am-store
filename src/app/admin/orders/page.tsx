import { Suspense } from "react";
import { OrdersManager } from "./_components/OrdersManager";

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500 shadow-sm">
          Loading orders...
        </div>
      }
    >
      <OrdersManager />
    </Suspense>
  );
}
