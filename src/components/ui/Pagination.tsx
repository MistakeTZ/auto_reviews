import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function getPaginationRange(currentPage: number, totalPages: number): (number | "...")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  if (currentPage <= 4) return [1, 2, 3, 4, 5, "...", totalPages];
  if (currentPage >= totalPages - 3) {
    return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

type PaginationProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  prevLabel: string;
  nextLabel: string;
};

const cell =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

export function Pagination({ page, totalPages, onChange, prevLabel, nextLabel }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(page - 1, 1))}
        disabled={page === 1}
        aria-label={prevLabel}
        className={cn(cell, "text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 disabled:hover:bg-transparent")}
      >
        <ChevronLeft size={16} />
      </button>
      {getPaginationRange(page, totalPages).map((p, idx) =>
        p === "..." ? (
          <span key={`gap-${idx}`} className="px-1 text-sm text-neutral-400">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={page === p ? "page" : undefined}
            className={cn(cell, page === p ? "bg-brand-600 text-white" : "text-neutral-600 hover:bg-neutral-100")}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onChange(Math.min(page + 1, totalPages))}
        disabled={page === totalPages}
        aria-label={nextLabel}
        className={cn(cell, "text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 disabled:hover:bg-transparent")}
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
