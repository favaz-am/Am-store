import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { Product, STOCK_STATUSES, type StockStatus } from "@/models";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search")?.trim() ?? "";
    const category = searchParams.get("category")?.trim() ?? "";
    const minPriceParam = searchParams.get("minPrice")?.trim() ?? "";
    const maxPriceParam = searchParams.get("maxPrice")?.trim() ?? "";
    const stockStatus = searchParams.get("stockStatus")?.trim() ?? "";
    const sortParam = searchParams.get("sort")?.trim() ?? "newest";

    const filter: Record<string, unknown> = {
      isActive: true,
    };

    if (search) {
      const regex = new RegExp(escapeRegExp(search), "i");
      filter.$or = [
        { title: regex },
        { description: regex },
        { tags: regex },
        { sku: regex },
      ];
    }

    if (category && category !== "ALL") {
      filter.category = new RegExp(`^${escapeRegExp(category)}$`, "i");
    }

    const priceFilter: Record<string, number> = {};
    if (minPriceParam !== "") {
      const minPrice = Number(minPriceParam);
      if (Number.isFinite(minPrice) && minPrice >= 0) {
        priceFilter.$gte = minPrice;
      }
    }
    if (maxPriceParam !== "") {
      const maxPrice = Number(maxPriceParam);
      if (Number.isFinite(maxPrice) && maxPrice >= 0) {
        priceFilter.$lte = maxPrice;
      }
    }
    if (Object.keys(priceFilter).length > 0) {
      filter.price = priceFilter;
    }

    if (stockStatus && STOCK_STATUSES.includes(stockStatus as StockStatus)) {
      filter.stockStatus = stockStatus;
    }

    let sortQuery: Record<string, 1 | -1> = { createdAt: -1 };
    if (sortParam === "price_asc") {
      sortQuery = { price: 1, createdAt: -1 };
    } else if (sortParam === "price_desc") {
      sortQuery = { price: -1, createdAt: -1 };
    }

    const [products, rawCategories] = await Promise.all([
      Product.find(filter).sort(sortQuery).lean(),
      Product.distinct("category", { isActive: true }),
    ]);

    const categories = rawCategories
      .filter((cat): cat is string => typeof cat === "string" && cat.trim().length > 0)
      .sort((a, b) => a.localeCompare(b));

    return NextResponse.json({ products, categories }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch products.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
