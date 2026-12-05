"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { fmt } from "../_lib/format";
import { formatBytes, preparePhoto, type PreparedPhoto, type PrepareResult } from "../_lib/image";

type PhotoDropProps = {
  t: (key: string) => string;
  language: "ru" | "en";
  photo: PreparedPhoto | null;
  onChange: (photo: PreparedPhoto | null) => void;
};

function issueText(result: Extract<PrepareResult, { ok: false }>, t: (key: string) => string) {
  switch (result.issue) {
    case "type":
      return t("abTests.photoBadType");
    case "size":
      return t("abTests.photoTooBig");
    case "decode":
      return t("abTests.photoDecode");
    default:
      return fmt(t("abTests.photoTooSmall"), { w: result.width ?? 0, h: result.height ?? 0 });
  }
}

/** Photo B: click or drop a file; it is checked and prepared for upload right away. */
export function PhotoDrop({ t, language, photo, onChange }: PhotoDropProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [issue, setIssue] = useState("");
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setProcessing(true);
    setIssue("");
    const result = await preparePhoto(file);
    setProcessing(false);
    if (!result.ok) {
      setIssue(issueText(result, t));
      return;
    }
    onChange(result.photo);
  };

  const warnings =
    photo?.warnings.map((warning) =>
      warning === "small"
        ? fmt(t("abTests.photoSmallWarn"), { w: photo.width, h: photo.height })
        : warning === "ratio"
          ? t("abTests.photoRatioWarn")
          : fmt(t("abTests.photoCompressed"), { size: formatBytes(photo.uploadBytes, language) }),
    ) ?? [];

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {photo ? (
        <div className="aspect-[3/4] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview from an object URL */}
          <img src={photo.previewUrl} alt={t("abTests.photoB")} className="h-full w-full object-cover" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          disabled={processing}
          className={cn(
            "flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 text-center transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500",
            dragging ? "border-accent-500 bg-accent-50" : "border-neutral-300 bg-white hover:border-accent-400",
          )}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600">
            {processing ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <ImagePlus size={20} aria-hidden />}
          </span>
          <span className="text-sm font-semibold text-neutral-900">
            {processing ? t("abTests.dropProcessing") : t("abTests.dropTitle")}
          </span>
          <span className="text-xs text-neutral-500">{t("abTests.dropHint")}</span>
        </button>
      )}

      {photo && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" loading={processing} onClick={() => inputRef.current?.click()}>
            {t("abTests.dropReplace")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange(null)}
          >
            {t("abTests.dropRemove")}
          </Button>
        </div>
      )}
      {issue && <p className="text-xs text-red-600">{issue}</p>}
      {warnings.map((text) => (
        <p key={text} className="text-xs text-amber-800">
          {text}
        </p>
      ))}
    </div>
  );
}
