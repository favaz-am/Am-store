import { NextResponse, type NextRequest } from "next/server";
import { buildAdminAuthResponse, verifyPassword } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { adminLoginSchema } from "@/lib/validations";
import { AdminUser } from "@/models";

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = adminLoginSchema.safeParse(body);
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

    const user = await AdminUser.findOne({
      email: parsed.data.email,
      isActive: true,
    }).select("+passwordHash");

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const isValid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    user.lastLoginAt = new Date();
    await user.save();

    return await buildAdminAuthResponse(user);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
