import { Crown, ImageOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { photoSrc } from "../_lib/api";

type PhotoThumbProps = {
  src: string | null | undefined;
  alt: string;
  /** sm — table rows, md — mobile cards, fill — takes the parent's width. */
  size?: "sm" | "md" | "fill";
  crown?: boolean;
  crownLabel?: string;
  className?: string;
};

const sizes = {
  sm: "w-12 rounded-lg",
  md: "w-16 rounded-lg",
  fill: "w-full rounded-2xl",
};

/** Product photo in the 3:4 frame WB uses for cards. */
export function PhotoThumb({ src, alt, size = "sm", crown, crownLabel, className }: PhotoThumbProps) {
  const url = photoSrc(src);
  return (
    <div className={cn("relative shrink-0", sizes[size], className)}>
      <div
        className={cn(
          "aspect-[3/4] w-full overflow-hidden border bg-neutral-50",
          size === "fill" ? "rounded-2xl" : "rounded-lg",
          crown ? "border-emerald-500" : "border-neutral-200",
        )}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- photos come from the API or WB CDN, sizes vary
          <img src={url} alt={alt} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-neutral-300">
            <ImageOff size={size === "fill" ? 32 : 16} aria-hidden />
          </div>
        )}
      </div>
      {crown && (
        <span
          title={crownLabel}
          className={cn(
            "absolute flex items-center justify-center rounded-full bg-emerald-600 text-white",
            size === "fill" ? "-top-3 -right-3 h-9 w-9" : "-top-2 -right-2 h-5 w-5",
          )}
        >
          <Crown size={size === "fill" ? 18 : 11} aria-hidden />
          {crownLabel && <span className="sr-only">{crownLabel}</span>}
        </span>
      )}
    </div>
  );
}
