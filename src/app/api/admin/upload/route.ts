import { NextResponse, type NextRequest } from "next/server";
import { deleteCloudinaryImage, uploadImageBuffer } from "@/lib/cloudinary";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const rawFiles = [
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ];

    const files = rawFiles.filter((entry): entry is File => entry instanceof File);
    if (files.length === 0) {
      return NextResponse.json(
        { error: "At least one image file is required." },
        { status: 400 }
      );
    }

    for (const file of files) {
      if (!file.type || !file.type.startsWith("image/")) {
        return NextResponse.json(
          { error: `Invalid file type for "${file.name}". Only image/* files are allowed.` },
          { status: 400 }
        );
      }

      if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 5MB maximum size limit.` },
          { status: 400 }
        );
      }
    }

    const images = await Promise.all(
      files.map(async (file) => {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        return uploadImageBuffer(buffer);
      })
    );

    return NextResponse.json({ images }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Image upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const publicId =
      body && typeof body === "object" && "publicId" in body
        ? (body as { publicId?: unknown }).publicId
        : undefined;

    if (typeof publicId !== "string" || !publicId.trim()) {
      return NextResponse.json({ error: "publicId is required." }, { status: 400 });
    }

    await deleteCloudinaryImage(publicId);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Image deletion failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
