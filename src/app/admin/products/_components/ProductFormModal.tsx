"use client";

import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import Image from "next/image";
import type { ProductDTO, ProductImageDTO } from "./types";

interface ProductFormModalProps {
  product: ProductDTO | null;
  onClose: () => void;
  onSaved: (saved: ProductDTO, isEdit: boolean) => void;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function toSlugPreview(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function ProductFormModal({ product, onClose, onSaved }: ProductFormModalProps) {
  const isEdit = Boolean(product);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(product?.title ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [compareAtPrice, setCompareAtPrice] = useState(
    product?.compareAtPrice != null ? String(product.compareAtPrice) : ""
  );
  const [stockCount, setStockCount] = useState(
    product ? String(product.stockCount) : "0"
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    product ? String(product.lowStockThreshold) : "5"
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [tagsInput, setTagsInput] = useState(product?.tags.join(", ") ?? "");
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [images, setImages] = useState<ProductImageDTO[]>(product?.images ?? []);

  const [sessionUploadedIds, setSessionUploadedIds] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function uploadFiles(fileList: FileList | File[]) {
    const selected = Array.from(fileList);
    if (selected.length === 0) return;

    for (const file of selected) {
      if (!file.type.startsWith("image/")) {
        setError(`"${file.name}" is not a valid image file.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`"${file.name}" exceeds the 5MB size limit.`);
        return;
      }
    }

    setError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      for (const file of selected) {
        formData.append("files", file);
      }

      const response = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as {
        images?: Array<{ url: string; publicId: string }>;
        error?: string;
      };

      if (!response.ok || !data.images) {
        setError(data.error ?? "Failed to upload images.");
        return;
      }

      const uploaded = data.images.map((img) => ({
        url: img.url,
        publicId: img.publicId,
        alt: title.trim(),
      }));

      setImages((prev) => [...prev, ...uploaded]);
      setSessionUploadedIds((prev) => [
        ...prev,
        ...uploaded.map((img) => img.publicId),
      ]);
    } catch {
      setError("Network error while uploading images.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      void uploadFiles(event.target.files);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files) {
      void uploadFiles(event.dataTransfer.files);
    }
  }

  async function handleRemoveImage(index: number) {
    const target = images[index];
    if (!target) return;

    setImages((prev) => prev.filter((_, idx) => idx !== index));

    if (sessionUploadedIds.includes(target.publicId)) {
      setSessionUploadedIds((prev) => prev.filter((id) => id !== target.publicId));
      try {
        await fetch("/api/admin/upload", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ publicId: target.publicId }),
        });
      } catch {
        // Non-fatal cleanup error for unsaved upload
      }
    }
  }

  async function handleCancel() {
    if (sessionUploadedIds.length > 0) {
      await Promise.allSettled(
        sessionUploadedIds.map((publicId) =>
          fetch("/api/admin/upload", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publicId }),
          })
        )
      );
    }
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (images.length === 0) {
      setError("Please upload at least one product image.");
      return;
    }

    const parsedPrice = Number(price);
    const parsedStock = Number(stockCount);
    const parsedThreshold = Number(lowStockThreshold);

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Please enter a valid price (0 or greater).");
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setError("Stock count must be a non-negative integer.");
      return;
    }
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setError("Low stock threshold must be a non-negative integer.");
      return;
    }

    let parsedCompareAt: number | null | undefined;
    if (compareAtPrice.trim() !== "") {
      const value = Number(compareAtPrice);
      if (!Number.isFinite(value) || value < 0) {
        setError("Compare-at price must be 0 or greater.");
        return;
      }
      parsedCompareAt = value;
    } else if (isEdit) {
      parsedCompareAt = null;
    }

    const tags = tagsInput
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    const payload: Record<string, unknown> = {
      title: title.trim(),
      sku: sku.trim().toUpperCase(),
      category: category.trim(),
      price: parsedPrice,
      stockCount: parsedStock,
      lowStockThreshold: parsedThreshold,
      description: description.trim(),
      tags,
      isActive,
      images: images.map((img) => ({
        url: img.url,
        publicId: img.publicId,
        alt: img.alt.trim(),
      })),
    };

    if (slug.trim()) {
      payload.slug = slug.trim().toLowerCase();
    }
    if (parsedCompareAt !== undefined) {
      payload.compareAtPrice = parsedCompareAt;
    }

    setIsSaving(true);
    try {
      const endpoint = isEdit
        ? `/api/admin/products/${product!._id}`
        : "/api/admin/products";

      const response = await fetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as { product?: ProductDTO; error?: string };
      if (!response.ok || !data.product) {
        setError(data.error ?? "Failed to save product.");
        return;
      }

      onSaved(data.product, isEdit);
    } catch {
      setError("Network error while saving product.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 id="product-modal-title" className="text-lg font-semibold text-zinc-900">
              {isEdit ? "Edit Product" : "Add Product"}
            </h2>
            <p className="text-xs text-zinc-500">
              {isEdit
                ? `Updating ${product?.title}`
                : "Create a new item in your store catalog."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCancel()}
            disabled={isSaving || isUploading}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Multi-Image Upload */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-800">
              Product Images <span className="text-red-500">*</span>
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition ${
                isDragging
                  ? "border-zinc-900 bg-zinc-100"
                  : "border-zinc-300 bg-zinc-50 hover:border-zinc-400"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <p className="text-sm font-medium text-zinc-800">
                {isUploading
                  ? "Uploading images to Cloudinary..."
                  : "Drag & drop images here, or click to select"}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                PNG, JPG, WebP up to 5MB each. At least 1 image required.
              </p>
            </div>

            {images.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((img, index) => (
                  <div
                    key={img.publicId}
                    className="rounded-lg border border-zinc-200 bg-white p-2"
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-md bg-zinc-100">
                      <Image
                        src={img.url}
                        alt={img.alt || title || "Product image"}
                        fill
                        sizes="180px"
                        className="object-cover"
                      />
                    </div>
                    <input
                      type="text"
                      value={img.alt}
                      onChange={(e) =>
                        setImages((prev) =>
                          prev.map((item, idx) =>
                            idx === index ? { ...item, alt: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Alt text (optional)"
                      className="mt-2 w-full rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-700 outline-none focus:border-zinc-500"
                    />
                    <button
                      type="button"
                      onClick={() => void handleRemoveImage(index)}
                      disabled={isSaving || isUploading}
                      className="mt-1.5 w-full rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="product-title" className="mb-1 block text-sm font-medium text-zinc-800">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                id="product-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Classic Cotton Hoodie"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="product-slug" className="mb-1 block text-sm font-medium text-zinc-800">
                Slug <span className="text-xs font-normal text-zinc-400">(optional)</span>
              </label>
              <input
                id="product-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={toSlugPreview(title) || "auto-generated-from-title"}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="product-sku" className="mb-1 block text-sm font-medium text-zinc-800">
                SKU <span className="text-red-500">*</span>
              </label>
              <input
                id="product-sku"
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                placeholder="AM-HOOD-001"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm uppercase text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="product-category" className="mb-1 block text-sm font-medium text-zinc-800">
                Category <span className="text-red-500">*</span>
              </label>
              <input
                id="product-category"
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Apparel"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="product-price" className="mb-1 block text-sm font-medium text-zinc-800">
                Price (₹) <span className="text-red-500">*</span>
              </label>
              <input
                id="product-price"
                type="number"
                required
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="1499"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="product-compare-price" className="mb-1 block text-sm font-medium text-zinc-800">
                Compare-at Price (₹)
              </label>
              <input
                id="product-compare-price"
                type="number"
                min={0}
                step="0.01"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="1999"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="product-stock" className="mb-1 block text-sm font-medium text-zinc-800">
                Stock Count <span className="text-red-500">*</span>
              </label>
              <input
                id="product-stock"
                type="number"
                required
                min={0}
                step={1}
                value={stockCount}
                onChange={(e) => setStockCount(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="product-threshold" className="mb-1 block text-sm font-medium text-zinc-800">
                Low Stock Threshold
              </label>
              <input
                id="product-threshold"
                type="number"
                min={0}
                step={1}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="product-description" className="mb-1 block text-sm font-medium text-zinc-800">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              id="product-description"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a clear description of material, sizing, and features..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label htmlFor="product-tags" className="mb-1 block text-sm font-medium text-zinc-800">
              Tags <span className="text-xs font-normal text-zinc-400">(comma-separated)</span>
            </label>
            <input
              id="product-tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="winter, cotton, unisex"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-zinc-800">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900"
            />
            Active (visible in store catalog)
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-zinc-200 pt-4">
            <button
              type="button"
              onClick={() => void handleCancel()}
              disabled={isSaving || isUploading}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploading}
              className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving
                ? isEdit
                  ? "Saving Changes..."
                  : "Creating Product..."
                : isEdit
                  ? "Save Changes"
                  : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
