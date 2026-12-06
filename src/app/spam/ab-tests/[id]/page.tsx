"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Pencil } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState, PageSkeleton } from "@/components/ui/States";
import SubscriptionGuard from "@/components/layout/SubscriptionGuard";
import { abFetch, ApiError, useAbBase } from "../_lib/api";
import { fmt, formatDate, formatInt, formatTime, plural, variantLetter } from "../_lib/format";
import type { AbTestDetails, Variant } from "../_lib/types";
import { CyclesLog } from "../_components/CyclesLog";
import { EditTestModal } from "../_components/EditTestModal";
import { MetricsTable } from "../_components/MetricsTable";
import { RowMenu } from "../_components/RowMenu";
import { StatusBadge } from "../_components/StatusBadge";
import { useTestActions } from "../_components/useTestActions";
import { VariantCard } from "../_components/VariantCard";
import { VerdictBanner } from "../_components/VerdictBanner";

function InfoCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-neutral-500">{label}</p>
      <div className="mt-1 text-sm font-semibold text-neutral-900">{children}</div>
    </div>
  );
}

export default function AbTestPage() {
  const { id } = useParams<{ id: string }>();
  const { jwtToken } = useAppStore();
  const { t, language } = useTranslation();
  const router = useRouter();
  const base = useAbBase();

  const [test, setTest] = useState<AbTestDetails | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    if (!jwtToken) return;
    try {
      setTest(await abFetch<AbTestDetails>(jwtToken, `/${id}`));
      setFailed(false);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 422)) setNotFound(true);
      else setFailed(true);
    }
  }, [jwtToken, id]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  // Starting, stopping and putting a photo back take up to a minute; a running test changes every ~30 minutes.
  const pollEvery = !test
    ? null
    : test.starting || test.stopping || test.pending_photo
      ? 10_000
      : test.status === "running"
        ? 60_000
        : null;

  useEffect(() => {
    if (!pollEvery) return;
    const timer = setInterval(load, pollEvery);
    return () => clearInterval(timer);
  }, [pollEvery, load]);

  const actions = useTestActions({
    token: jwtToken,
    t,
    onChanged: setTest,
    onDeleted: () => router.push(base),
  });

  const backLink = (
    <Link href={base} className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-800">
      <ArrowLeft size={16} aria-hidden />
      {t("abTests.back")}
    </Link>
  );

  if (notFound || (!test && failed)) {
    return (
      <SubscriptionGuard>
        <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-6xl mx-auto space-y-6">
          {backLink}
          <EmptyState
            title={notFound ? t("abTests.notFound") : t("common.error")}
            description={notFound ? undefined : t("common.errorHint")}
            action={
              notFound ? undefined : (
                <Button variant="outline" onClick={load}>
                  {t("common.retry")}
                </Button>
              )
            }
            className="rounded-2xl border border-dashed border-neutral-300"
          />
        </div>
      </SubscriptionGuard>
    );
  }

  if (!test) {
    return (
      <SubscriptionGuard>
        <PageSkeleton />
      </SubscriptionGuard>
    );
  }

  const colored = test.status !== "running" && test.status !== "scheduled";
  const days = `${test.duration_days} ${plural(test.duration_days, t("abTests.daysForms"), language)}`;
  const target: Variant | null = test.pending_photo ?? test.photo_in_card;
  const isDone = test.status === "finished" || test.status === "stopped" || test.status === "error";

  return (
    <SubscriptionGuard>
      <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-6xl mx-auto space-y-6">
        {backLink}

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-neutral-900">{test.name}</h1>
              <StatusBadge test={test} t={t} />
            </div>
            <p className="text-sm text-neutral-500">
              {[test.product_name, `${t("abTests.wbArticle")} ${test.nm_id}`, test.vendor_code].filter(Boolean).join(" · ")}
              {" · "}
              <a
                href={test.wb_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent-700 hover:text-accent-800"
              >
                {t("abTests.openOnWb")}
                <ExternalLink size={12} aria-hidden />
              </a>
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {test.actions.stop && (
              <Button variant="outline" loading={actions.isBusy(test.id, "stop")} onClick={() => actions.stop(test)}>
                {t("abTests.stop")}
              </Button>
            )}
            {test.actions.start && (
              <Button variant="accent" loading={actions.isBusy(test.id, "start")} onClick={() => actions.start(test)}>
                {test.status === "scheduled" ? t("abTests.startNow") : t("abTests.restart")}
              </Button>
            )}
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil size={16} aria-hidden />
              {t("abTests.edit")}
            </Button>
            <RowMenu
              label={t("abTests.actionsLabel")}
              items={[
                { label: t("abTests.repeat"), onSelect: () => router.push(`${base}/new?nm=${test.nm_id}`), hidden: !isDone },
                {
                  label: test.archived ? t("abTests.unarchive") : t("abTests.archive"),
                  onSelect: () => actions.setArchived(test, !test.archived),
                  hidden: !test.actions.archive,
                },
                { label: t("abTests.delete"), onSelect: () => actions.remove(test), hidden: !test.actions.delete, danger: true },
              ]}
            />
          </div>
        </div>

        <VerdictBanner test={test} t={t} language={language} />

        <Card>
          <CardContent className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <InfoCell label={t("abTests.startCol")}>{formatDate(test.started_at ?? test.start_at, language, true)}</InfoCell>
            <InfoCell label={t("abTests.endCol")}>{formatDate(test.finished_at ?? test.ends_at, language, true)}</InfoCell>
            <InfoCell label={t("abTests.durationCol")}>
              {days}
              {test.progress !== null && (
                <>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100" aria-hidden>
                    <div className="h-full rounded-full bg-accent-500" style={{ width: `${Math.round(test.progress * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-xs font-normal text-neutral-500">
                    {fmt(t("abTests.progress"), { p: `${Math.round(test.progress * 100)}%` })}
                  </p>
                </>
              )}
            </InfoCell>
            <InfoCell label={fmt(t("abTests.rotationInfo"), { n: test.rotation_minutes })}>
              {test.status === "running" && test.current_variant ? (
                <>
                  {t("abTests.inCard")}: {t(test.current_variant === "a" ? "abTests.photoA" : "abTests.photoB")}
                  {test.next_switch_at && (
                    <p className="text-xs font-normal text-neutral-500">
                      {fmt(t("abTests.nextSwitch"), { time: formatTime(test.next_switch_at, language) })}
                    </p>
                  )}
                </>
              ) : (
                "—"
              )}
            </InfoCell>
          </CardContent>
          <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-neutral-100 px-5 py-3 text-xs text-neutral-500">
            <span>{test.apply_winner ? t("abTests.applyWinnerOn") : t("abTests.applyWinnerOff")}</span>
            {test.max_views > 0 && <span>{fmt(t("abTests.maxViewsInfo"), { n: formatInt(test.max_views, language) })}</span>}
            <span>
              {test.campaigns
                ? fmt(t("abTests.campaignsList"), { list: test.campaigns.map((c) => c.name || `#${c.id}`).join(", ") })
                : t("abTests.campaignsAll")}
            </span>
          </div>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <VariantCard test={test} variant="a" t={t} language={language} colored={colored} />
          <VariantCard test={test} variant="b" t={t} language={language} colored={colored} />
        </div>

        {test.actions.apply && test.photo_in_card && (
          <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-base font-semibold text-neutral-900">{t("abTests.cardPhotoTitle")}</p>
              <p className="mt-1 text-sm text-neutral-600">
                {fmt(t("abTests.cardPhotoNow"), { v: variantLetter(test.photo_in_card, t) })}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(["a", "b"] as Variant[])
                .filter((variant) => variant !== target && test.photos[variant]?.saved)
                .map((variant) => (
                  <Button
                    key={variant}
                    variant="outline"
                    loading={actions.isBusy(test.id, "apply")}
                    onClick={() => actions.apply(test, variant)}
                  >
                    {fmt(t("abTests.putPhoto"), { v: variantLetter(variant, t) })}
                  </Button>
                ))}
            </div>
          </Card>
        )}

        <MetricsTable metrics={test.metrics} t={t} language={language} colored={colored} />

        {test.note && (
          <Card>
            <CardHeader>
              <CardTitle>{t("abTests.noteLabel")}</CardTitle>
            </CardHeader>
            <CardContent className="whitespace-pre-line text-sm text-neutral-700">{test.note}</CardContent>
          </Card>
        )}

        <CyclesLog test={test} t={t} language={language} />

        {editing && (
          <EditTestModal
            test={test}
            jwt={jwtToken}
            t={t}
            onClose={() => setEditing(false)}
            onSaved={(updated) => {
              setTest(updated);
              setEditing(false);
            }}
          />
        )}
      </div>
    </SubscriptionGuard>
  );
}
