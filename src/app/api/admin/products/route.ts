import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { productCreateSchema } from "@/lib/validations";
import { Product, STOCK_STATUSES, type StockStatus } from "@/models";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isDuplicateKeyError(error: unknown): { isDuplicate: boolean; field?: string } {
  if (!error || typeof error !== "object") {
    return { isDuplicate: false };
  }

  const err = error as { code?: unknown; keyPattern?: Record<string, unknown> };
  if (err.code !== 11000) {
    return { isDuplicate: false };
  }

  const field = err.keyPattern ? Object.keys(err.keyPattern)[0] : undefined;
  return { isDuplicate: true, field };
}

async function generateUniqueSlug(title: string): Promise<string> {
  const baseSlug = slugify(title) || `product-${Date.now()}`;
  let candidate = baseSlug;
  let counter = 2;

  while (await Product.exists({ slug: candidate })) {
    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }

  return candidate;
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const search = request.nextUrl.searchParams.get("search")?.trim() ?? "";
    const category = request.nextUrl.searchParams.get("category")?.trim() ?? "";
    const stockStatus = request.nextUrl.searchParams.get("stockStatus")?.trim() ?? "";

    const filter: Record<string, unknown> = {};

    if (search) {
      const regex = new RegExp(escapeRegExp(search), "i");
      filter.$or = [
        { title: regex },
        { sku: regex },
        { category: regex },
        { tags: regex },
      ];
    }

    if (category && category !== "ALL") {
      filter.category = new RegExp(`^${escapeRegExp(category)}$`, "i");
    }

    if (
      stockStatus &&
      STOCK_STATUSES.includes(stockStatus as StockStatus)
    ) {
      filter.stockStatus = stockStatus;
    }

    const products = await Product.find(filter).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ products }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load products.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = productCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await connectDB();

    const { slug: providedSlug, compareAtPrice, ...rest } = parsed.data;
    let resolvedSlug: string;

    if (providedSlug) {
      resolvedSlug = slugify(providedSlug);
      if (!resolvedSlug) {
        return NextResponse.json(
          { error: "Slug must contain alphanumeric characters." },
          { status: 400 }
        );
      }
    } else {
      resolvedSlug = await generateUniqueSlug(rest.title);
    }

    const product = await Product.create({
      ...rest,
      slug: resolvedSlug,
      sku: rest.sku.toUpperCase(),
      ...(compareAtPrice != null ? { compareAtPrice } : {}),
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const dup = isDuplicateKeyError(error);
    if (dup.isDuplicate) {
      const label = dup.field === "sku" ? "SKU" : dup.field === "slug" ? "slug" : "SKU or slug";
      return NextResponse.json(
        { error: `A product with this ${label} already exists.` },
        { status: 409 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to create product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
