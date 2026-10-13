import type { BadgeTone } from "@/components/ui/Badge";
import type { FilterTag } from "@/components/inbox/FilterTags";

/* eslint-disable @typescript-eslint/no-explicit-any -- reviews come untyped from the store */
export type Review = any;

export type ReviewStatus = "none" | "fetched" | "auto" | "manually" | "pending";
export type StatusFilter = "all" | Exclude<ReviewStatus, "pending">;
export type TriFilter = "all" | "yes" | "no";

export type ReviewFilters = {
  query: string;
  status: StatusFilter;
  stars: number[];
  product: string;
  withComment: TriFilter;
  withAnswer: TriFilter;
  withPhoto: TriFilter;
  withVideo: TriFilter;
  editable: TriFilter;
  dateFrom: string;
  dateTo: string;
};

export const EMPTY_FILTERS: ReviewFilters = {
  query: "",
  status: "all",
  stars: [],
  product: "all",
  withComment: "all",
  withAnswer: "all",
  withPhoto: "all",
  withVideo: "all",
  editable: "all",
  dateFrom: "",
  dateTo: "",
};

export const STATUS_FILTERS: StatusFilter[] = ["all", "none", "fetched", "auto", "manually"];

export function normalizeStatus(status?: string, answerText?: string): ReviewStatus {
  if (status === "auto-answered") return "auto";
  if (status === "manual-review") return "manually";
  if ((status === "none" || status === "pending" || status === "fetched") && (answerText || "").trim()) {
    return "manually";
  }
  if (status === "none" || status === "fetched" || status === "auto" || status === "manually") return status;
  return "pending";
}

export const STATUS_META: Record<ReviewStatus, { label: string; tone: BadgeTone }> = {
  none: { label: "reviews.none", tone: "neutral" },
  fetched: { label: "reviews.fetched", tone: "brand" },
  auto: { label: "reviews.autoAnswered", tone: "success" },
  manually: { label: "reviews.manually", tone: "accent" },
  pending: { label: "reviews.pending", tone: "warning" },
};

export const statusFilterLabel = (f: StatusFilter) => (f === "all" ? "reviews.all" : STATUS_META[f].label);

export type ProductMeta = { name: string; photo?: string };

export function indexProducts(products: unknown): Record<string, ProductMeta> {
  const map: Record<string, ProductMeta> = {};
  const add = (key: string, value: any) => {
    const nmId = String(key || "").trim();
    if (!nmId) return;
    map[nmId] = {
      name: String(value?.name || value?.title || `WB #${nmId}`),
      photo: value?.photo ? String(value.photo) : undefined,
    };
  };
  if (Array.isArray(products)) {
    products.forEach((p: any) => add(p?.nmId, p));
  } else if (products && typeof products === "object") {
    Object.entries(products as Record<string, any>).forEach(([nmId, value]) => add(value?.nmId || nmId, value));
  }
  return map;
}

export const productNameOf = (review: Review, products: Record<string, ProductMeta>) =>
  products[String(review.nmId || "")]?.name || review.productName || "";

const tri = (value: boolean, filter: TriFilter) => filter === "all" || (filter === "yes" ? value : !value);

export function filterReviews(reviews: Review[], f: ReviewFilters, products: Record<string, ProductMeta>) {
  const from = f.dateFrom ? new Date(`${f.dateFrom}T00:00:00`) : null;
  const to = f.dateTo ? new Date(`${f.dateTo}T23:59:59`) : null;
  const q = f.query.trim().toLowerCase();

  return reviews.filter((r) => {
    if (q) {
      const id = String(r.wb_review_id || r.id || "").toLowerCase();
      const user = String(r.userName || "").toLowerCase();
      if (!id.includes(q) && !user.includes(q)) return false;
    }
    if (f.status !== "all" && normalizeStatus(r.status, r.autoAnswerText) !== f.status) return false;
    if (f.stars.length > 0 && !f.stars.includes(Number(r.rating))) return false;
    if (f.product !== "all" && productNameOf(r, products) !== f.product) return false;
    if (!tri(Boolean((r.text || "").trim() || (r.pros || "").trim() || (r.cons || "").trim()), f.withComment)) {
      return false;
    }
    if (!tri(Boolean((r.autoAnswerText || "").trim()), f.withAnswer)) return false;
    if (!tri(Number(r.photosCount || 0) > 0, f.withPhoto)) return false;
    if (!tri(Boolean(r.hasVideo), f.withVideo)) return false;
    if (!tri(r.editable !== false, f.editable)) return false;
    if (from || to) {
      const date = r.date ? new Date(r.date) : null;
      if (!date || Number.isNaN(date.getTime())) return false;
      if (from && date < from) return false;
      if (to && date > to) return false;
    }
    return true;
  });
}

/** Chips for the active filters; `set` applies a patch to the filter state. */
export function buildFilterTags(
  f: ReviewFilters,
  set: (patch: Partial<ReviewFilters>) => void,
  t: (key: string) => string,
): FilterTag[] {
  const tags: FilterTag[] = [];
  const yesNo = (key: keyof ReviewFilters, value: TriFilter, yes: string, no: string) => {
    if (value !== "all") tags.push({ id: key, label: value === "yes" ? yes : no, onClear: () => set({ [key]: "all" }) });
  };

  if (f.status !== "all") {
    tags.push({ id: "status", label: t(statusFilterLabel(f.status)), onClear: () => set({ status: "all" }) });
  }
  f.stars.forEach((star) =>
    tags.push({ id: `star-${star}`, label: `★ ${star}`, onClear: () => set({ stars: f.stars.filter((s) => s !== star) }) }),
  );
  if (f.product !== "all") {
    tags.push({
      id: "product",
      label: f.product.length > 24 ? `${f.product.slice(0, 24)}…` : f.product,
      onClear: () => set({ product: "all" }),
    });
  }
  yesNo("withComment", f.withComment, "С комментарием", "Без комментария");
  yesNo("withAnswer", f.withAnswer, "С ответом", "Без ответа");
  yesNo("withPhoto", f.withPhoto, "С фото", "Без фото");
  yesNo("withVideo", f.withVideo, "С видео", "Без видео");
  yesNo("editable", f.editable, "Редактируемый", "Нередактируемый");
  if (f.dateFrom || f.dateTo) {
    const label = f.dateFrom && f.dateTo ? `${f.dateFrom} – ${f.dateTo}` : f.dateFrom ? `С ${f.dateFrom}` : `По ${f.dateTo}`;
    tags.push({ id: "date", label, onClear: () => set({ dateFrom: "", dateTo: "" }) });
  }
  return tags;
}
