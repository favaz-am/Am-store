import { Navbar } from "@/components/storefront/Navbar";
import { StorefrontCatalog } from "@/components/storefront/StorefrontCatalog";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero Banner */}
        <section className="mb-8 overflow-hidden rounded-3xl bg-zinc-950 px-6 py-10 text-white shadow-sm sm:px-10 sm:py-12">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium uppercase tracking-wider text-zinc-300">
              Curated Storefront
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everyday essentials, crafted for quality.
            </h1>
            <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
              Browse our live catalog at Am-store with real-time stock visibility
              and instant filtering across categories.
            </p>
          </div>
        </section>

        <StorefrontCatalog />
      </main>
    </div>
  );
}
