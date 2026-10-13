import { Field, Input, Select } from "@/components/ui/Input";
import { QuestionFilters, STATUS_LABELS, StatusFilter, TriFilter } from "../_lib/questions";

type Props = {
  filters: QuestionFilters;
  set: (patch: Partial<QuestionFilters>) => void;
  productOptions: string[];
  t: (key: string) => string;
};

export function QuestionFiltersPanel({ filters, set, productOptions, t }: Props) {
  return (
    <div className="space-y-5">
      <Field label={t("questions.filterStatus")} htmlFor="q-status">
        <Select id="q-status" value={filters.status} onChange={(e) => set({ status: e.target.value as StatusFilter })}>
          {(Object.keys(STATUS_LABELS) as StatusFilter[]).map((s) => (
            <option key={s} value={s}>
              {t(STATUS_LABELS[s])}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t("questions.filterProduct")} htmlFor="q-product">
        <Select id="q-product" value={filters.product} onChange={(e) => set({ product: e.target.value })}>
          <option value="all">{t("questions.all")}</option>
          {productOptions.map((product) => (
            <option key={product} value={product}>
              {product}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t("questions.filterWithAnswer")} htmlFor="q-answer">
        <Select id="q-answer" value={filters.withAnswer} onChange={(e) => set({ withAnswer: e.target.value as TriFilter })}>
          <option value="all">{t("questions.all")}</option>
          <option value="yes">{t("questions.yes")}</option>
          <option value="no">{t("questions.no")}</option>
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t("questions.filterDateFrom")} htmlFor="q-from">
          <Input id="q-from" type="date" value={filters.dateFrom} onChange={(e) => set({ dateFrom: e.target.value })} />
        </Field>
        <Field label={t("questions.filterDateTo")} htmlFor="q-to">
          <Input id="q-to" type="date" value={filters.dateTo} onChange={(e) => set({ dateTo: e.target.value })} />
        </Field>
      </div>
    </div>
  );
}
