import type { FilterTag } from "@/components/inbox/FilterTags";

export type QuestionItem = {
  id: string;
  nm_id?: string | null;
  product_name?: string | null;
  text: string;
  answer_text?: string | null;
  proposed_answer_text?: string | null;
  date?: string | null;
  editable?: boolean | null;
  state?: string | null;
  is_answered: boolean;
  user_name?: string | null;
};

export type ReplyState = "none" | "wbRu";
export type StatusFilter = "all" | "answered" | "answeredGlobal" | "answeredPrivate" | "unanswered";
export type TriFilter = "all" | "yes" | "no";

export type QuestionFilters = {
  status: StatusFilter;
  product: string;
  withAnswer: TriFilter;
  dateFrom: string;
  dateTo: string;
};

export const EMPTY_FILTERS: QuestionFilters = {
  status: "all",
  product: "all",
  withAnswer: "all",
  dateFrom: "",
  dateTo: "",
};

export const STATUS_LABELS: Record<StatusFilter, string> = {
  all: "questions.all",
  answered: "questions.answered",
  answeredGlobal: "questions.answeredGlobal",
  answeredPrivate: "questions.answeredPrivate",
  unanswered: "questions.unanswered",
};

/* eslint-disable @typescript-eslint/no-explicit-any -- products come untyped from the store */
export function indexProductNames(products: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (Array.isArray(products)) {
    products.forEach((p: any) => {
      const nmId = String(p?.nmId || "").trim();
      if (nmId) map[nmId] = String(p?.name || `WB #${nmId}`);
    });
  } else if (products && typeof products === "object") {
    Object.entries(products as Record<string, any>).forEach(([nmId, value]) => {
      const key = String(value?.nmId || nmId || "").trim();
      if (key) map[key] = String(value?.name || value?.title || `WB #${key}`);
    });
  }
  return map;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const productNameOf = (q: QuestionItem, names: Record<string, string>) =>
  names[String(q.nm_id || "")] || q.product_name || "";

const tri = (value: boolean, filter: TriFilter) => filter === "all" || (filter === "yes" ? value : !value);

export function filterQuestions(questions: QuestionItem[], f: QuestionFilters, names: Record<string, string>) {
  const from = f.dateFrom ? new Date(`${f.dateFrom}T00:00:00`) : null;
  const to = f.dateTo ? new Date(`${f.dateTo}T23:59:59`) : null;

  return questions.filter((q) => {
    if (f.status === "answered" && !q.is_answered) return false;
    if (f.status === "answeredGlobal" && (!q.is_answered || q.state !== "wbRu")) return false;
    if (f.status === "answeredPrivate" && (!q.is_answered || q.state !== "none")) return false;
    if (f.status === "unanswered" && q.is_answered) return false;
    if (f.product !== "all" && productNameOf(q, names) !== f.product) return false;
    if (!tri(Boolean((q.answer_text || "").trim()), f.withAnswer)) return false;
    if (from || to) {
      const date = q.date ? new Date(q.date) : null;
      if (!date || Number.isNaN(date.getTime())) return false;
      if (from && date < from) return false;
      if (to && date > to) return false;
    }
    return true;
  });
}

export function buildFilterTags(
  f: QuestionFilters,
  set: (patch: Partial<QuestionFilters>) => void,
  t: (key: string) => string,
): FilterTag[] {
  const tags: FilterTag[] = [];
  if (f.status !== "all") tags.push({ id: "status", label: t(STATUS_LABELS[f.status]), onClear: () => set({ status: "all" }) });
  if (f.product !== "all") {
    tags.push({
      id: "product",
      label: f.product.length > 24 ? `${f.product.slice(0, 24)}…` : f.product,
      onClear: () => set({ product: "all" }),
    });
  }
  if (f.withAnswer !== "all") {
    tags.push({
      id: "with-answer",
      label: `${t("questions.filterWithAnswer")}: ${f.withAnswer === "yes" ? t("questions.yes") : t("questions.no")}`,
      onClear: () => set({ withAnswer: "all" }),
    });
  }
  if (f.dateFrom || f.dateTo) {
    const label = f.dateFrom && f.dateTo ? `${f.dateFrom} – ${f.dateTo}` : f.dateFrom ? `С ${f.dateFrom}` : `По ${f.dateTo}`;
    tags.push({ id: "date", label, onClear: () => set({ dateFrom: "", dateTo: "" }) });
  }
  return tags;
}
