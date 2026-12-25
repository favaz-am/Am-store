import mongoose from "mongoose";
import { NextResponse, type NextRequest } from "next/server";
import { deleteCloudinaryImage } from "@/lib/cloudinary";
import { connectDB } from "@/lib/db";
import { productUpdateSchema } from "@/lib/validations";
import { Product } from "@/models";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    await connectDB();
    const product = await Product.findById(id).lean();
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ product }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = productUpdateSchema.safeParse(body);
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
    const product = await Product.findById(id);
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const updates = parsed.data;
    const previousPublicIds = product.images.map((img) => img.publicId);

    if (updates.title !== undefined) product.title = updates.title;
    if (updates.slug !== undefined) {
      const normalizedSlug = slugify(updates.slug);
      if (!normalizedSlug) {
        return NextResponse.json(
          { error: "Slug must contain alphanumeric characters." },
          { status: 400 }
        );
      }
      product.slug = normalizedSlug;
    }
    if (updates.sku !== undefined) product.sku = updates.sku.toUpperCase();
    if (updates.description !== undefined) product.description = updates.description;
    if (updates.category !== undefined) product.category = updates.category;
    if (updates.price !== undefined) product.price = updates.price;
    if (updates.compareAtPrice !== undefined) {
      product.compareAtPrice =
        updates.compareAtPrice === null ? undefined : updates.compareAtPrice;
    }
    if (updates.images !== undefined) product.images = updates.images;
    if (updates.stockCount !== undefined) product.stockCount = updates.stockCount;
    if (updates.lowStockThreshold !== undefined) {
      product.lowStockThreshold = updates.lowStockThreshold;
    }
    if (updates.tags !== undefined) product.tags = updates.tags;
    if (updates.isActive !== undefined) product.isActive = updates.isActive;

    await product.save();

    if (updates.images !== undefined) {
      const nextPublicIds = new Set(product.images.map((img) => img.publicId));
      const removedPublicIds = previousPublicIds.filter((pid) => !nextPublicIds.has(pid));
      if (removedPublicIds.length > 0) {
        await Promise.allSettled(
          removedPublicIds.map((pid) => deleteCloudinaryImage(pid))
        );
      }
    }

    return NextResponse.json({ product }, { status: 200 });
  } catch (error) {
    const dup = isDuplicateKeyError(error);
    if (dup.isDuplicate) {
      const label = dup.field === "sku" ? "SKU" : dup.field === "slug" ? "slug" : "SKU or slug";
      return NextResponse.json(
        { error: `A product with this ${label} already exists.` },
        { status: 409 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to update product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    await connectDB();
    const product = await Product.findByIdAndDelete(id);
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (product.images.length > 0) {
      await Promise.allSettled(
        product.images.map((img) => deleteCloudinaryImage(img.publicId))
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
