"use client";

import React, { useRef, useState } from "react";
import { Camera, Check, RefreshCw, Sparkles, X } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import { WardrobeProcessingJobDto } from "@/lib/api/types";
import {
  OmniButton,
  OmniFileUploader,
  OmniModal,
  OmniSelect,
  OmniStateBanner,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniScan } from "@/components/omnimotion";

export function UploadScanModal({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [jobs, setJobs] = useState<WardrobeProcessingJobDto[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Editable review fields for the active job
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Tops");
  const [subcategory, setSubcategory] = useState("");
  const [primaryColor, setPrimaryColor] = useState("Charcoal");
  const [pattern, setPattern] = useState("Solid");
  const [material, setMaterial] = useState("");
  const [season, setSeason] = useState("All-Season");
  const [collectionName, setCollectionName] = useState("");
  const [priceInr, setPriceInr] = useState("");
  const [saving, setSaving] = useState(false);

  const activeJob = jobs[activeIdx] || null;

  const populateForm = (job: WardrobeProcessingJobDto) => {
    const p = job.predicted_attributes_json;
    setName(p.name || job.filename);
    setCategory(p.macro_category || "Tops");
    setSubcategory(p.subcategory || "");
    setPrimaryColor(p.primary_color || "Charcoal");
    setPattern(p.pattern || "Solid");
    setMaterial(
      p.material && !p.material.startsWith("Unverified") ? p.material : ""
    );
  };

  const processFiles = async (files: File[]) => {
    setError(null);
    setUploading(true);
    try {
      const created: WardrobeProcessingJobDto[] = [];
      for (const f of files) {
        const res = await omniApi.uploadWardrobeJob(f);
        created.push(res.data);
      }
      if (files[0]) {
        setPreviewUrl(URL.createObjectURL(files[0]));
      }
      setJobs(created);
      setActiveIdx(0);
      if (created[0]) populateForm(created[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const startCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera capture is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 50);
    } catch {
      setError("Unable to access camera. Check browser permissions.");
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 512;
    canvas.height = video.videoHeight || 512;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(video, 0, 0);
    const stream = video.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    setCameraActive(false);
    canvas.toBlob((blob) => {
      if (blob) {
        processFiles([new File([blob], "camera_capture.png", { type: "image/png" })]);
      }
    }, "image/png");
  };

  const handleConfirm = async () => {
    if (!activeJob) return;
    setSaving(true);
    setError(null);
    try {
      const parsedPrice = priceInr.trim() ? Math.round(Number(priceInr) * 100) : null;
      await omniApi.confirmWardrobeJob(activeJob.id, {
        name: name.trim() || "New Garment",
        macro_category: category,
        subcategory: subcategory.trim() || null,
        primary_color: primaryColor.trim() || "Charcoal",
        pattern,
        material: material.trim() || null,
        material_confidence: material.trim() ? 1.0 : 0.25,
        attributes_verified: true,
        season,
        collection_name: collectionName.trim() || null,
        purchase_price_minor: parsedPrice,
      });

      const remaining = jobs.filter((_, idx) => idx !== activeIdx);
      setJobs(remaining);
      if (remaining.length > 0) {
        setActiveIdx(0);
        populateForm(remaining[0]);
      } else {
        onSaved();
        onOpenChange(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save garment.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob) return;
    await omniApi.cancelWardrobeJob(activeJob.id).catch(() => {});
    const remaining = jobs.filter((_, idx) => idx !== activeIdx);
    setJobs(remaining);
    if (remaining[0]) populateForm(remaining[0]);
  };

  const bbox = activeJob?.detections_json?.[0]?.bbox_norm;

  return (
    <OmniModal
      open={open}
      onOpenChange={onOpenChange}
      title="Add to OmniCloset"
      description="Upload single or bulk garment photos. Review and correct all detected attributes before saving."
    >
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        {error && (
          <OmniStateBanner
            kind="error"
            title="Pipeline Notice"
            description={error}
            actionLabel="Retry"
            onAction={() => setError(null)}
          />
        )}

        {!activeJob && !cameraActive && (
          <div className="space-y-3">
            <OmniFileUploader onFilesSelected={processFiles} />
            <div className="flex justify-center">
              <OmniButton
                size="sm"
                variant="secondary"
                leftIcon={<Camera className="h-4 w-4" />}
                onClick={startCamera}
              >
                Use Camera Capture
              </OmniButton>
            </div>
            {uploading && <OmniScan scanning label="Running detection & color extraction..." />}
          </div>
        )}

        {cameraActive && (
          <div className="space-y-3">
            <video ref={videoRef} autoPlay playsInline className="w-full rounded-[14px] bg-black" />
            <div className="flex gap-2">
              <OmniButton size="sm" variant="primary" onClick={capturePhoto}>
                Capture Garment
              </OmniButton>
              <OmniButton size="sm" variant="ghost" onClick={() => setCameraActive(false)}>
                Cancel
              </OmniButton>
            </div>
          </div>
        )}

        {activeJob && (
          <div className="space-y-4">
            {/* Bounding Box & Segmentation Preview */}
            <div className="relative overflow-hidden rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3">
              <div className="flex items-center justify-between text-xs text-[var(--omni-text-muted)]">
                <span>Job {activeIdx + 1} of {jobs.length} · {activeJob.filename}</span>
                <span className="font-mono text-[#268E82]">
                  Mask {activeJob.detections_json?.[0]?.mask_coverage_pct ?? 0}%
                </span>
              </div>
              {previewUrl && (
                <div className="relative mt-2 h-40 w-full overflow-hidden rounded-[10px] bg-black/20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Uploaded garment preview" className="h-full w-full object-contain" />
                  {bbox && (
                    <div
                      className="pointer-events-none absolute border-2 border-[#268E82] rounded-[6px]"
                      style={{
                        left: `${bbox[0] * 100}%`,
                        top: `${bbox[1] * 100}%`,
                        width: `${bbox[2] * 100}%`,
                        height: `${bbox[3] * 100}%`,
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            {activeJob.duplicate_candidates_json.length > 0 && (
              <OmniStateBanner
                kind="error"
                title="Possible Duplicate Detected"
                description={`Similar to "${activeJob.duplicate_candidates_json[0].name}" (${Math.round(
                  activeJob.duplicate_candidates_json[0].similarity * 100
                )}% match).`}
              />
            )}

            <div className="rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-accent-soft)]/40 px-3 py-2 text-xs text-[var(--omni-text-secondary)] flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#7265E8]" />
              <span>
                Material estimation has low certainty without textile label — please verify below.
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <OmniTextField label="Item Name" value={name} onChange={(e) => setName(e.target.value)} />
              <OmniSelect
                label="Category"
                value={category}
                onValueChange={setCategory}
                options={[
                  { value: "Tops", label: "Tops" },
                  { value: "Bottoms", label: "Bottoms" },
                  { value: "Outerwear", label: "Outerwear" },
                  { value: "Shoes", label: "Shoes" },
                  { value: "Dresses", label: "Dresses" },
                  { value: "Accessories", label: "Accessories" },
                ]}
              />
              <OmniTextField label="Subcategory" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} placeholder="e.g. Oxford Shirt" />
              <OmniTextField label="Primary Color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
              <OmniTextField label="Pattern" value={pattern} onChange={(e) => setPattern(e.target.value)} />
              <OmniTextField label="Material (Unverified)" value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="e.g. 100% Cotton" />
              <OmniSelect
                label="Season"
                value={season}
                onValueChange={setSeason}
                options={[
                  { value: "All-Season", label: "All-Season" },
                  { value: "Summer", label: "Summer" },
                  { value: "Winter", label: "Winter" },
                  { value: "Monsoon", label: "Monsoon" },
                ]}
              />
              <OmniTextField label="Collection" value={collectionName} onChange={(e) => setCollectionName(e.target.value)} placeholder="e.g. Work Staples" />
              <OmniTextField label="Purchase Price (₹)" type="number" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} placeholder="2499" />
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-[var(--omni-border-subtle)]">
              <div className="flex gap-2">
                <OmniButton size="sm" variant="ghost" leftIcon={<X className="h-3.5 w-3.5" />} onClick={handleCancelJob}>
                  Cancel Job
                </OmniButton>
                <OmniButton size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => setJobs([])}>
                  Re-upload
                </OmniButton>
              </div>
              <OmniButton size="sm" variant="primary" isLoading={saving} leftIcon={<Check className="h-3.5 w-3.5" />} onClick={handleConfirm}>
                Save to OmniCloset
              </OmniButton>
            </div>
          </div>
        )}
      </div>
    </OmniModal>
  );
}
