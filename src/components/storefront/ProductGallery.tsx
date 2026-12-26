"use client";

import { useState } from "react";
import Image from "next/image";
import type { StorefrontProductImage } from "./types";

interface ProductGalleryProps {
  images: StorefrontProductImage[];
  title: string;
}

export function ProductGallery({ images, title }: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const safeIndex = selectedIndex < images.length ? selectedIndex : 0;
  const activeImage = images[safeIndex];

  if (!activeImage) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-100 text-sm text-zinc-400">
        No product image available
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
        <Image
          src={activeImage.url}
          alt={activeImage.alt || title}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover"
        />
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
          {images.map((image, index) => {
            const isSelected = index === safeIndex;
            return (
              <button
                key={`${image.publicId}-${index}`}
                type="button"
                onClick={() => setSelectedIndex(index)}
                aria-label={`View image ${index + 1} of ${title}`}
                aria-pressed={isSelected}
                className={`relative aspect-square overflow-hidden rounded-xl border bg-zinc-100 transition ${
                  isSelected
                    ? "border-zinc-900 ring-2 ring-zinc-900 ring-offset-1"
                    : "border-zinc-200 opacity-75 hover:opacity-100"
                }`}
              >
                <Image
                  src={image.url}
                  alt={image.alt || `${title} thumbnail ${index + 1}`}
                  fill
                  sizes="120px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
