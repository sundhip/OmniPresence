"use client";

import React, { useId, useState } from "react";
import { UploadCloud, X } from "lucide-react";
import { OmniIconButton } from "./Button";

export function OmniFileUploader({
  accept = "image/png,image/jpeg,image/webp",
  maxSizeMb = 10,
  onFilesSelected,
}: {
  accept?: string;
  maxSizeMb?: number;
  onFilesSelected?: (files: File[]) => void;
}) {
  const id = useId();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const oversized = files.find((f) => f.size > maxSizeMb * 1024 * 1024);
    if (oversized) {
      setError(`${oversized.name} exceeds ${maxSizeMb} MB limit.`);
      return;
    }
    setError(null);
    setStatus(`${files.length} file(s) ready for private upload`);
    onFilesSelected?.(files);
  };

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
        className="omni-focus-ring flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-[var(--omni-border-strong)] bg-[var(--omni-surface)] px-6 py-8 text-center transition-colors hover:border-[var(--omni-accent)] hover:bg-[var(--omni-accent-soft)]/30"
      >
        <UploadCloud className="h-7 w-7 text-[var(--omni-accent-contrast)]" />
        <span className="text-sm font-medium text-[var(--omni-text-primary)]">
          Drop image or click to browse
        </span>
        <span className="text-xs text-[var(--omni-text-muted)]">
          PNG, JPEG, WebP up to {maxSizeMb} MB · Private user-scoped storage
        </span>
        <input
          id={id}
          type="file"
          accept={accept}
          multiple
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </label>
      {status && (
        <p className="text-xs text-[var(--omni-success)]">{status}</p>
      )}
      {error && <p className="text-xs text-[var(--omni-error)]">{error}</p>}
    </div>
  );
}

export interface GalleryAsset {
  id: string;
  title: string;
  subtitle: string;
  swatch: string;
}

export function OmniImageGallery({ assets }: { assets: GalleryAsset[] }) {
  const [selected, setSelected] = useState<GalleryAsset | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {assets.map((asset) => (
          <button
            key={asset.id}
            type="button"
            onClick={() => setSelected(asset)}
            className="omni-focus-ring group flex flex-col overflow-hidden rounded-[15px] border border-[var(--omni-border)] bg-[var(--omni-surface)] text-left transition-transform hover:-translate-y-0.5"
          >
            <div
              className="h-24 w-full"
              style={{
                background: `linear-gradient(135deg, ${asset.swatch} 0%, #20232F 100%)`,
              }}
            />
            <div className="p-3">
              <p className="truncate text-xs font-semibold text-[var(--omni-text-primary)]">
                {asset.title}
              </p>
              <p className="truncate text-[11px] text-[var(--omni-text-muted)]">
                {asset.subtitle}
              </p>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-[18px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="h-48 w-full"
              style={{
                background: `linear-gradient(135deg, ${selected.swatch} 0%, #11131B 100%)`,
              }}
            />
            <div className="flex items-center justify-between p-4">
              <div>
                <h4 className="font-display text-sm font-bold text-[var(--omni-text-primary)]">
                  {selected.title}
                </h4>
                <p className="text-xs text-[var(--omni-text-muted)]">
                  {selected.subtitle}
                </p>
              </div>
              <OmniIconButton
                label="Close preview"
                size="sm"
                onClick={() => setSelected(null)}
              >
                <X className="h-4 w-4" />
              </OmniIconButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
