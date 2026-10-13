import { Search } from "lucide-react";
import { Input, Select } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { RuleFilters } from "../_lib/rules";

type RulesToolbarProps = {
  filters: RuleFilters;
  onChange: (filters: RuleFilters) => void;
  t: (key: string) => string;
};

const STATUSES = [
  ["all", "spam.filterAll"],
  ["active", "spam.filterActive"],
  ["inactive", "spam.filterInactive"],
] as const;

export function RulesToolbar({ filters, onChange, t }: RulesToolbarProps) {
  const set = (patch: Partial<RuleFilters>) => onChange({ ...filters, ...patch });

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div role="radiogroup" aria-label={t("spam.status")} className="inline-flex rounded-lg bg-neutral-100 p-0.5">
        {STATUSES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={filters.status === value}
            onClick={() => set({ status: value })}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              filters.status === value ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800",
            )}
          >
            {t(label)}
          </button>
        ))}
      </div>

      <div className="relative flex-1 sm:max-w-xs">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
        <Input
          type="search"
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
          placeholder={t("spam.searchPlaceholder")}
          aria-label={t("spam.searchPlaceholder")}
          className="h-9 pl-9"
        />
      </div>

      <Select
        value={filters.sortBy}
        onChange={(e) => set({ sortBy: e.target.value as RuleFilters["sortBy"] })}
        aria-label={t("spam.sortBy")}
        className="h-9 sm:ml-auto sm:w-auto"
      >
        <option value="last_sent">{t("spam.sortLastSent")}</option>
        <option value="new">{t("spam.sortNew")}</option>
        <option value="old">{t("spam.sortOld")}</option>
      </Select>
    </div>
  );
}
