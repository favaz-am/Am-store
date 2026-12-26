import { NextResponse, type NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { Product } from "@/models";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const normalizedSlug = slug.trim().toLowerCase();

    if (!normalizedSlug) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    await connectDB();

    const product = await Product.findOne({
      slug: normalizedSlug,
      isActive: true,
    }).lean();

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const relatedProducts = await Product.find({
      isActive: true,
      category: product.category,
      _id: { $ne: product._id },
    })
      .sort({ createdAt: -1 })
      .limit(4)
      .lean();

    return NextResponse.json({ product, relatedProducts }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
