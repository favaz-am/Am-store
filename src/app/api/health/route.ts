import { connectDB } from "@/lib/db";

export async function GET() {
  try {
    await connectDB();
    return Response.json({ ok: true, db: "connected" }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database connection failed";
    return Response.json({ ok: false, db: "disconnected", error: message }, { status: 500 });
  }
}
