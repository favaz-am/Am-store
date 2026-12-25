import { Suspense } from "react";
import { ProductsManager } from "./_components/ProductsManager";

export default function AdminProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500 shadow-sm">
          Loading products...
        </div>
      }
    >
      <ProductsManager />
    </Suspense>
  );
}
