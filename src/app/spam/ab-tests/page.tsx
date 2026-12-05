"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FlaskConical, Plus, SearchX } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "@/hooks/useTranslation";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/States";
import SubscriptionGuard from "@/components/layout/SubscriptionGuard";
import { abFetch, useAbBase } from "./_lib/api";
import type { AbAccess, AbTestSummary } from "./_lib/types";
import { AccessCard } from "./_components/AccessCard";
import { HowItWorks } from "./_components/HowItWorks";
import { TestsTable } from "./_components/TestsTable";
import { useTestActions } from "./_components/useTestActions";

type TabKey = "all" | "scheduled" | "running" | "finished" | "stopped" | "error" | "archive";

const TAB_LABELS: Record<TabKey, string> = {
  all: "abTests.tabAll",
  scheduled: "abTests.tabScheduled",
  running: "abTests.tabRunning",
  finished: "abTests.tabFinished",
  stopped: "abTests.tabStopped",
  error: "abTests.tabError",
  archive: "abTests.tabArchive",
};

function inTab(test: AbTestSummary, tab: TabKey): boolean {
  if (tab === "archive") return test.archived;
  if (test.archived) return false;
  return tab === "all" || test.status === tab;
}

/** Something will change within a minute: a test is starting, stopping or a photo is being put back. */
function isTransitional(test: AbTestSummary) {
  return test.starting || test.stopping || !!test.pending_photo;
}

export default function AbTestsPage() {
  const { jwtToken } = useAppStore();
  const { t, language } = useTranslation();
  const base = useAbBase();

  const [tests, setTests] = useState<AbTestSummary[] | null>(null);
  const [access, setAccess] = useState<AbAccess | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<TabKey>("all");

  const load = useCallback(async () => {
    if (!jwtToken) return;
    try {
      const [list, acc] = await Promise.all([
        abFetch<AbTestSummary[]>(jwtToken, "/"),
        abFetch<AbAccess>(jwtToken, "/access"),
      ]);
      setTests(list);
      setAccess(acc);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [jwtToken]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  // Refresh while something is about to change; running tests change every ~30 minutes.
  const pollEvery = useMemo(() => {
    if (!tests) return null;
    if (tests.some(isTransitional)) return 10_000;
    if (tests.some((test) => test.status === "running")) return 60_000;
    return null;
  }, [tests]);

  useEffect(() => {
    if (!pollEvery) return;
    const timer = setInterval(load, pollEvery);
    return () => clearInterval(timer);
  }, [pollEvery, load]);

  const actions = useTestActions({
    token: jwtToken,
    t,
    onChanged: (updated) =>
      setTests((prev) => prev?.map((test) => (test.id === updated.id ? updated : test)) ?? prev),
    onDeleted: (id) => setTests((prev) => prev?.filter((test) => test.id !== id) ?? prev),
  });

  const tabs = (Object.keys(TAB_LABELS) as TabKey[]).map((key) => ({
    value: key,
    label: t(TAB_LABELS[key]),
    count: key === "all" || !tests ? undefined : tests.filter((test) => inTab(test, key)).length || undefined,
  }));
  const visible = tests?.filter((test) => inTab(test, tab)) ?? [];

  const createButton = (
    <Link href={`${base}/new`} className={buttonClasses({ variant: "accent" })}>
      <Plus size={16} />
      {t("abTests.create")}
    </Link>
  );

  return (
    <SubscriptionGuard>
      <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-6xl mx-auto space-y-6">
        <PageHeader title={t("abTests.title")} description={t("abTests.description")} actions={createButton} />

        {access && !access.ready && <AccessCard access={access} jwt={jwtToken} t={t} onChange={setAccess} />}

        <div className="overflow-x-auto">
          <Tabs tabs={tabs} value={tab} onChange={setTab} className="min-w-max" />
        </div>

        {failed && !tests ? (
          <EmptyState
            title={t("abTests.loadError")}
            description={t("common.errorHint")}
            action={
              <Button variant="outline" onClick={load}>
                {t("common.retry")}
              </Button>
            }
            className="rounded-2xl border border-dashed border-neutral-300"
          />
        ) : !tests ? (
          <div className="space-y-3" role="status" aria-label={t("common.loading")}>
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : tests.length === 0 ? (
          <EmptyState
            icon={<FlaskConical size={28} />}
            title={t("abTests.emptyTitle")}
            description={t("abTests.emptyText")}
            action={createButton}
            className="rounded-2xl border border-dashed border-neutral-300"
          />
        ) : visible.length === 0 ? (
          <EmptyState icon={<SearchX size={28} />} title={t("abTests.emptyTab")} />
        ) : (
          <TestsTable tests={visible} base={base} t={t} language={language} actions={actions} />
        )}

        {access?.ready && <AccessCard access={access} jwt={jwtToken} t={t} onChange={setAccess} />}
        <HowItWorks t={t} />
      </div>
    </SubscriptionGuard>
  );
}
