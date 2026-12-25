import { NextResponse } from "next/server";
import { buildAdminAuthResponse, hashPassword } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { AdminUser } from "@/models";

export async function POST() {
  try {
    await connectDB();

    const demoEmail = (process.env.DEMO_ADMIN_EMAIL || "demo@amstore.com")
      .trim()
      .toLowerCase();
    const demoPassword = process.env.DEMO_ADMIN_PASSWORD || "DemoPassword123!";

    let user = await AdminUser.findOne({ email: demoEmail });

    if (!user) {
      const passwordHash = await hashPassword(demoPassword);
      user = await AdminUser.create({
        name: "Demo Admin",
        email: demoEmail,
        passwordHash,
        role: "DEMO_ADMIN",
        isActive: true,
        lastLoginAt: new Date(),
      });
    } else {
      if (!user.isActive) {
        return NextResponse.json({ error: "Demo admin account is disabled." }, { status: 403 });
      }
      user.lastLoginAt = new Date();
      await user.save();
    }

    return await buildAdminAuthResponse(user);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Demo login failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
