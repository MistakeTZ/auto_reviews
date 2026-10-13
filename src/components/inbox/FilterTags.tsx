import { X } from "lucide-react";

export type FilterTag = { id: string; label: string; onClear: () => void };

/** Removable chips for the currently applied filters. */
export function FilterTags({ tags, clearLabel }: { tags: FilterTag[]; clearLabel: string }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag.id}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white py-1 pl-2.5 pr-1 text-xs font-medium text-neutral-700"
        >
          {tag.label}
          <button
            type="button"
            onClick={tag.onClear}
            aria-label={`${clearLabel}: ${tag.label}`}
            className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X size={12} />
          </button>
        </span>
      ))}
    </div>
  );
}
