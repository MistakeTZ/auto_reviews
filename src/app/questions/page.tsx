"use client";

import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CircleHelp, Filter, RotateCw } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "@/hooks/useTranslation";
import SubscriptionGuard from "@/components/layout/SubscriptionGuard";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader, EmptyState, Skeleton, PageSkeleton } from "@/components/ui/States";
import { FilterTags } from "@/components/inbox/FilterTags";
import { toast } from "@/components/ui/Feedback";
import {
  buildFilterTags,
  EMPTY_FILTERS,
  filterQuestions,
  indexProductNames,
  productNameOf,
  QuestionFilters,
  QuestionItem,
  ReplyState,
} from "./_lib/questions";
import { QuestionFiltersPanel } from "./_components/QuestionFiltersPanel";
import { QuestionCard } from "./_components/QuestionCard";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";
const PAGE_SIZE = 10;

type Flags = Record<string, boolean>;

function QuestionsPageContent() {
  const jwtToken = useAppStore((state) => state.jwtToken);
  const products = useAppStore((state) => state.products);
  const { t } = useTranslation();
  const searchParams = useSearchParams();

  const [allQuestions, setAllQuestions] = useState<QuestionItem[]>([]);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [filters, setFilters] = useState<QuestionFilters>(EMPTY_FILTERS);

  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [replyState, setReplyState] = useState<Record<string, ReplyState>>({});
  const [isReplying, setIsReplying] = useState<Flags>({});
  const [isGeneratingReply, setIsGeneratingReply] = useState<Flags>({});
  const [isEditingAnswer, setIsEditingAnswer] = useState<Flags>({});

  // Deep link from a notification: /questions?questionId=…&replyText=…&replyState=…
  useEffect(() => {
    const questionId = searchParams.get("questionId") || searchParams.get("id");
    const replyTextParam = searchParams.get("replyText");
    const replyStateParam = searchParams.get("replyState");
    if (!questionId || !replyTextParam) return;

    setReplyText((prev) => ({ ...prev, [questionId]: replyTextParam }));
    setReplyState((prev) => ({ ...prev, [questionId]: replyStateParam === "wbRu" ? "wbRu" : "none" }));
    setIsEditingAnswer((prev) => ({ ...prev, [questionId]: true }));
  }, [searchParams]);

  const patchFilters = useCallback((patch: Partial<QuestionFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }, []);

  const handleReply = async (id: string) => {
    const text = replyText[id];
    if (!text || !text.trim()) return;

    const state = replyState[id] || "none";

    setIsReplying((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await fetch(`${API_URL}/questions/${id}/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtToken}`,
        },
        body: JSON.stringify({ text, state }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || "Failed to submit reply");
      }

      const updatedQuestion = await res.json();

      setAllQuestions((prev) =>
        prev.map((q) =>
          q.id === id
            ? {
                ...updatedQuestion,
                is_answered: true,
              }
            : q,
        ),
      );

      setReplyText((prev) => ({ ...prev, [id]: "" }));
      setIsEditingAnswer((prev) => ({ ...prev, [id]: false }));
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setIsReplying((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleGenerateReply = async (id: string) => {
    setIsGeneratingReply((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await fetch(
        `${API_URL}/questions/${encodeURIComponent(id)}/generate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwtToken}`,
          },
        },
      );

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || "Failed to generate reply");
      }

      const data = await res.json();
      const text = String(data?.text || "").trim();
      if (!text) {
        throw new Error("Failed to generate reply");
      }

      setReplyText((prev) => ({ ...prev, [id]: text }));
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setIsGeneratingReply((prev) => ({ ...prev, [id]: false }));
    }
  };

  const loadQuestions = useCallback(async () => {
    if (!jwtToken) {
      setAllQuestions([]);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/questions/?include_answered=true&take=100`,
        {
          headers: {
            Authorization: `Bearer ${jwtToken}`,
          },
        },
      );

      if (!res.ok) {
        setAllQuestions([]);
        return;
      }

      const data = await res.json();
      setAllQuestions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setAllQuestions([]);
    } finally {
      setIsLoading(false);
    }
  }, [jwtToken]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleSync = async () => {
    setIsSyncing(true);
    setPage(1);
    try {
      if (!jwtToken) {
        setAllQuestions([]);
        return;
      }

      const res = await fetch(
        `${API_URL}/questions/sync?include_answered=true&take=100`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwtToken}`,
          },
        },
      );

      if (res.ok) {
        const data = await res.json();
        setAllQuestions(Array.isArray(data) ? data : []);
      } else {
        await loadQuestions();
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const productNames = useMemo(() => indexProductNames(products), [products]);
  const filteredQuestions = useMemo(
    () => filterQuestions(allQuestions, filters, productNames),
    [allQuestions, filters, productNames],
  );
  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageQuestions = filteredQuestions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const productOptions = useMemo(
    () =>
      Array.from(new Set(allQuestions.map((q) => productNameOf(q, productNames)).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [allQuestions, productNames],
  );

  const tags = buildFilterTags(filters, patchFilters, t);

  return (
    <SubscriptionGuard>
      <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-4xl mx-auto space-y-6">
        <PageHeader
          title={t("questions.title")}
          actions={
            <>
              <Button variant="outline" onClick={handleSync} loading={isSyncing}>
                {!isSyncing && <RotateCw size={14} />}
                {isSyncing ? t("questions.syncing") : t("questions.syncQuestions")}
              </Button>
              <Button variant="outline" onClick={() => setIsFilterMenuOpen(true)}>
                <Filter size={14} />
                {t("questions.filters")}
                {tags.length > 0 && <span className="rounded bg-brand-600 px-1.5 text-xs text-white">{tags.length}</span>}
              </Button>
            </>
          }
        />

        <FilterTags tags={tags} clearLabel={t("common.delete")} />

        <Drawer
          open={isFilterMenuOpen}
          onClose={() => setIsFilterMenuOpen(false)}
          title={t("questions.filters")}
          closeLabel={t("questions.closeFilters")}
          footer={
            <>
              <Button variant="outline" className="flex-1" onClick={() => patchFilters(EMPTY_FILTERS)}>
                {t("questions.resetFilters")}
              </Button>
              <Button className="flex-[2]" onClick={() => setIsFilterMenuOpen(false)}>
                {t("questions.showQuestionsBtn")} ({filteredQuestions.length})
              </Button>
            </>
          }
        >
          <QuestionFiltersPanel filters={filters} set={patchFilters} productOptions={productOptions} t={t} />
        </Drawer>

        {isLoading ? (
          <div className="space-y-4" role="status" aria-label={t("questions.loading")}>
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        ) : pageQuestions.length === 0 ? (
          <EmptyState
            icon={<CircleHelp size={28} />}
            title={t("questions.noQuestions")}
            className="rounded-2xl border border-dashed border-neutral-300"
          />
        ) : (
          <div className="space-y-4">
            {pageQuestions.map((question) => (
              <QuestionCard
                key={question.id}
                question={question}
                productName={productNameOf(question, productNames)}
                reply={replyText[question.id] || ""}
                replyState={replyState[question.id] || "none"}
                editing={!!isEditingAnswer[question.id]}
                sending={!!isReplying[question.id]}
                generating={!!isGeneratingReply[question.id]}
                onReplyChange={(text) => setReplyText((prev) => ({ ...prev, [question.id]: text }))}
                onReplyStateChange={(state) => setReplyState((prev) => ({ ...prev, [question.id]: state }))}
                onSend={() => handleReply(question.id)}
                onGenerate={() => handleGenerateReply(question.id)}
                onEdit={() => {
                  setReplyText((prev) => ({ ...prev, [question.id]: String(question.answer_text || "") }));
                  setReplyState((prev) => ({ ...prev, [question.id]: question.state === "wbRu" ? "wbRu" : "none" }));
                  setIsEditingAnswer((prev) => ({ ...prev, [question.id]: true }));
                }}
                onCancelEdit={() => setIsEditingAnswer((prev) => ({ ...prev, [question.id]: false }))}
                t={t}
              />
            ))}
          </div>
        )}

        <Pagination
          page={safePage}
          totalPages={totalPages}
          onChange={setPage}
          prevLabel={t("questions.back")}
          nextLabel={t("questions.next")}
        />
      </div>
    </SubscriptionGuard>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QuestionsPageContent />
    </Suspense>
  );
}
