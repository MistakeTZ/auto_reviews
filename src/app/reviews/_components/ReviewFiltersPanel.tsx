import { Star } from "lucide-react";
import { Field, Input, Select } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { ReviewFilters, STATUS_FILTERS, statusFilterLabel, TriFilter } from "../_lib/reviews";

type Props = {
  filters: ReviewFilters;
  set: (patch: Partial<ReviewFilters>) => void;
  productOptions: string[];
  t: (key: string) => string;
};

const TRI_FIELDS = [
  ["withComment", "reviews.filterWithComment"],
  ["withAnswer", "reviews.filterWithAnswer"],
  ["withPhoto", "reviews.filterWithPhoto"],
  ["withVideo", "reviews.filterWithVideo"],
  ["editable", "reviews.filterEditable"],
] as const;

export function ReviewFiltersPanel({ filters, set, productOptions, t }: Props) {
  const toggleStar = (star: number) =>
    set({
      stars: filters.stars.includes(star)
        ? filters.stars.filter((s) => s !== star)
        : [...filters.stars, star].sort((a, b) => a - b),
    });

  const chip = (active: boolean) =>
    cn(
      "inline-flex h-8 items-center gap-1 rounded-md border px-3 text-sm font-medium transition-colors",
      active ? "border-brand-600 bg-brand-50 text-brand-700" : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50",
    );

  return (
    <div className="space-y-5">
      <Field label={t("reviews.filterStatus")} htmlFor="f-status">
        <Select id="f-status" value={filters.status} onChange={(e) => set({ status: e.target.value as ReviewFilters["status"] })}>
          {STATUS_FILTERS.map((f) => (
            <option key={f} value={f}>
              {t(statusFilterLabel(f))}
            </option>
          ))}
        </Select>
      </Field>

      <div className="space-y-1.5">
        <p className="text-sm font-medium text-neutral-800">{t("reviews.filterStars")}</p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => set({ stars: [] })} className={chip(filters.stars.length === 0)}>
            {t("reviews.all")}
          </button>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              aria-pressed={filters.stars.includes(star)}
              onClick={() => toggleStar(star)}
              className={chip(filters.stars.includes(star))}
            >
              <Star size={12} className="fill-amber-400 text-amber-400" />
              {star}
            </button>
          ))}
        </div>
      </div>

      <Field label={t("reviews.filterProduct")} htmlFor="f-product">
        <Select id="f-product" value={filters.product} onChange={(e) => set({ product: e.target.value })}>
          <option value="all">{t("reviews.all")}</option>
          {productOptions.map((product) => (
            <option key={product} value={product}>
              {product}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        {TRI_FIELDS.map(([key, label]) => (
          <Field key={key} label={t(label)} htmlFor={`f-${key}`}>
            <Select id={`f-${key}`} value={filters[key]} onChange={(e) => set({ [key]: e.target.value as TriFilter })}>
              <option value="all">{t("reviews.all")}</option>
              <option value="yes">{t("reviews.yes")}</option>
              <option value="no">{t("reviews.no")}</option>
            </Select>
          </Field>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t("reviews.filterDateFrom")} htmlFor="f-from">
          <Input id="f-from" type="date" value={filters.dateFrom} onChange={(e) => set({ dateFrom: e.target.value })} />
        </Field>
        <Field label={t("reviews.filterDateTo")} htmlFor="f-to">
          <Input id="f-to" type="date" value={filters.dateTo} onChange={(e) => set({ dateTo: e.target.value })} />
        </Field>
      </div>
    </div>
  );
}
