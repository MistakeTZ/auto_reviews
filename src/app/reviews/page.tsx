"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { Filter, MessageSquare, RotateCw, Search } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "@/hooks/useTranslation";
import SubscriptionGuard from "@/components/layout/SubscriptionGuard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Drawer } from "@/components/ui/Drawer";
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader, EmptyState, Skeleton } from "@/components/ui/States";
import { FilterTags } from "@/components/inbox/FilterTags";
import { toast } from "@/components/ui/Feedback";
import {
  buildFilterTags,
  EMPTY_FILTERS,
  filterReviews,
  indexProducts,
  productNameOf,
  Review,
  ReviewFilters,
} from "./_lib/reviews";
import { ReviewFiltersPanel } from "./_components/ReviewFiltersPanel";
import { ReviewCard } from "./_components/ReviewCard";

const PAGE_SIZE = 10;

type Flags = Record<string, boolean>;

export default function ReviewsPage() {
  const fetchReviews = useAppStore((state) => state.fetchReviews);
  const products = useAppStore((state) => state.products);
  const markAsAnswered = useAppStore((state) => state.markReviewAsAnswered);
  const generateReviewReply = useAppStore((state) => state.generateReviewReply);
  const syncReviews = useAppStore((state) => state.syncReviews);
  const { t } = useTranslation();

  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [filters, setFilters] = useState<ReviewFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);

  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [isReplying, setIsReplying] = useState<Flags>({});
  const [isGenerating, setIsGenerating] = useState<Flags>({});
  const [isEditing, setIsEditing] = useState<Flags>({});

  const patchFilters = useCallback((patch: Partial<ReviewFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }, []);

  const loadAllReviews = useCallback(async () => {
    setIsLoading(true);
    try {
      setAllReviews((await fetchReviews(undefined, undefined, "all")) || []);
    } catch (err) {
      console.error(err);
      setAllReviews([]);
    } finally {
      setIsLoading(false);
    }
  }, [fetchReviews]);

  useEffect(() => {
    loadAllReviews();
  }, [loadAllReviews]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await syncReviews();
      setPage(1);
      await loadAllReviews();
    } catch (err) {
      console.error(err);
      toast.error(t("common.error"));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleReply = async (id: string) => {
    const text = replyText[id];
    if (!text?.trim()) return;
    setIsReplying((prev) => ({ ...prev, [id]: true }));
    try {
      await markAsAnswered(id, text);
      setAllReviews((prev) =>
        prev.map((r) => (String(r.id) === String(id) ? { ...r, status: "manual-review", autoAnswerText: text } : r)),
      );
      setReplyText((prev) => ({ ...prev, [id]: "" }));
      setIsEditing((prev) => ({ ...prev, [id]: false }));
    } catch (err) {
      console.error(err);
      toast.error(t("common.error"));
    } finally {
      setIsReplying((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleGenerateReply = async (id: string) => {
    setIsGenerating((prev) => ({ ...prev, [id]: true }));
    try {
      const generated = await generateReviewReply(id);
      if (generated) setReplyText((prev) => ({ ...prev, [id]: generated }));
    } catch (err) {
      console.error(err);
      toast.error(t("common.error"));
    } finally {
      setIsGenerating((prev) => ({ ...prev, [id]: false }));
    }
  };

  const productsByNmId = useMemo(() => indexProducts(products), [products]);

  const filteredReviews = useMemo(
    () => filterReviews(allReviews, filters, productsByNmId),
    [allReviews, filters, productsByNmId],
  );

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageReviews = filteredReviews.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const productOptions = useMemo(
    () =>
      Array.from(new Set(allReviews.map((r) => productNameOf(r, productsByNmId)).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [allReviews, productsByNmId],
  );

  // Search has its own input, so it is not shown as a chip.
  const tags = buildFilterTags({ ...filters, query: "" }, patchFilters, t);

  return (
    <SubscriptionGuard>
      <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-4xl mx-auto space-y-6">
        <PageHeader
          title={t("reviews.title")}
          actions={
            <Button variant="outline" onClick={handleSync} loading={isSyncing}>
              {!isSyncing && <RotateCw size={14} />}
              {isSyncing ? t("reviews.syncing") : t("reviews.syncReviews")}
            </Button>
          }
        />

        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <Input
                type="search"
                value={filters.query}
                onChange={(e) => patchFilters({ query: e.target.value })}
                placeholder={t("reviews.searchPlaceholder")}
                aria-label={t("reviews.searchPlaceholder")}
                className="pl-9"
              />
            </div>
            <Button variant="outline" onClick={() => setIsFilterMenuOpen(true)}>
              <Filter size={14} />
              {t("reviews.filters")}
              {tags.length > 0 && (
                <span className="rounded bg-brand-600 px-1.5 text-xs text-white">{tags.length}</span>
              )}
            </Button>
          </div>
          <FilterTags tags={tags} clearLabel={t("common.delete")} />
        </div>

        <Drawer
          open={isFilterMenuOpen}
          onClose={() => setIsFilterMenuOpen(false)}
          title={t("reviews.filters")}
          closeLabel={t("reviews.closeFilters")}
          footer={
            <>
              <Button variant="outline" className="flex-1" onClick={() => patchFilters({ ...EMPTY_FILTERS, query: filters.query })}>
                {t("reviews.resetFilters")}
              </Button>
              <Button className="flex-[2]" onClick={() => setIsFilterMenuOpen(false)}>
                {t("reviews.showReviewsBtn")} ({filteredReviews.length})
              </Button>
            </>
          }
        >
          <ReviewFiltersPanel filters={filters} set={patchFilters} productOptions={productOptions} t={t} />
        </Drawer>

        {isLoading ? (
          <div className="space-y-4" role="status" aria-label={t("reviews.loading")}>
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        ) : pageReviews.length === 0 ? (
          <EmptyState
            icon={<MessageSquare size={28} />}
            title={t("reviews.noReviews")}
            className="rounded-2xl border border-dashed border-neutral-300"
          />
        ) : (
          <div className="space-y-4">
            {pageReviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                product={productsByNmId[String(review.nmId || "")]}
                reply={replyText[review.id] || ""}
                editing={!!isEditing[review.id]}
                sending={!!isReplying[review.id]}
                generating={!!isGenerating[review.id]}
                onReplyChange={(text) => setReplyText((prev) => ({ ...prev, [review.id]: text }))}
                onSend={() => handleReply(review.id)}
                onGenerate={() => handleGenerateReply(review.id)}
                onEdit={() => {
                  setReplyText((prev) => ({ ...prev, [review.id]: String(review.autoAnswerText || "") }));
                  setIsEditing((prev) => ({ ...prev, [review.id]: true }));
                }}
                onCancelEdit={() => setIsEditing((prev) => ({ ...prev, [review.id]: false }))}
                t={t}
              />
            ))}
          </div>
        )}

        <Pagination
          page={safePage}
          totalPages={totalPages}
          onChange={setPage}
          prevLabel={t("reviews.back")}
          nextLabel={t("reviews.next")}
        />
      </div>
    </SubscriptionGuard>
  );
}
