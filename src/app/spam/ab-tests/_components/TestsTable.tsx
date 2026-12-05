"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { fmt, formatDate, resultText } from "../_lib/format";
import type { AbTestSummary, Variant } from "../_lib/types";
import { PhotoThumb } from "./PhotoThumb";
import { RowMenu } from "./RowMenu";
import { StatusBadge } from "./StatusBadge";
import type { useTestActions } from "./useTestActions";

type Lang = "ru" | "en";

type TestsTableProps = {
  tests: AbTestSummary[];
  base: string;
  t: (key: string) => string;
  language: Lang;
  actions: ReturnType<typeof useTestActions>;
};

function crowned(test: AbTestSummary, variant: Variant) {
  return test.status !== "running" && test.verdict.kind === "winner" && test.verdict.winner === variant;
}

function Dates({ test, t, language, which }: { test: AbTestSummary; t: TestsTableProps["t"]; language: Lang; which: "start" | "end" }) {
  if (which === "start") {
    if (test.started_at) return <>{formatDate(test.started_at, language)}</>;
    if (test.status === "scheduled") return <span className="text-neutral-400">{formatDate(test.start_at, language, true)}</span>;
    return <>—</>;
  }
  if (test.finished_at) return <>{formatDate(test.finished_at, language)}</>;
  if (test.status === "running" && test.ends_at) {
    return <span className="text-neutral-400">{fmt(t("abTests.until"), { date: formatDate(test.ends_at, language) })}</span>;
  }
  return <>—</>;
}

/** One line for the mobile card: only the dates the test actually has. */
function dateRange(test: AbTestSummary, t: TestsTableProps["t"], language: Lang): string {
  if (!test.started_at) {
    if (test.status === "scheduled") return `${t("abTests.startCol")}: ${formatDate(test.start_at, language, true)}`;
    return test.finished_at ? formatDate(test.finished_at, language) : "";
  }
  const start = formatDate(test.started_at, language);
  if (test.finished_at) return `${start} — ${formatDate(test.finished_at, language)}`;
  if (test.ends_at) return `${start} — ${fmt(t("abTests.until"), { date: formatDate(test.ends_at, language) })}`;
  return start;
}

function Progress({ value }: { value: number | null }) {
  if (value === null) return null;
  return (
    <div className="mt-2 h-1 w-24 overflow-hidden rounded-full bg-neutral-100" aria-hidden>
      <div className="h-full rounded-full bg-accent-500" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

function Meta({ test, t, language }: { test: AbTestSummary; t: TestsTableProps["t"]; language: Lang }) {
  return (
    <div className="mt-1 space-y-0.5 text-xs text-neutral-500">
      <p>
        {t("abTests.wbArticle")}: {test.nm_id}
      </p>
      {test.vendor_code && (
        <p>
          {t("abTests.vendorCode")}: {test.vendor_code}
        </p>
      )}
      <p>
        {t("abTests.createdAt")}: {formatDate(test.created_at, language)}
      </p>
    </div>
  );
}

/** Tests list: a table on desktop, cards on phones. */
export function TestsTable({ tests, base, t, language, actions }: TestsTableProps) {
  const router = useRouter();

  const menu = (test: AbTestSummary) =>
    actions.isBusy(test.id) ? (
      <span className="flex h-8 w-8 items-center justify-center text-neutral-400">
        <Loader2 size={16} className="animate-spin" aria-label={t("common.loading")} />
      </span>
    ) : (
      <RowMenu
        label={t("abTests.actionsLabel")}
        items={[
          { label: t("abTests.open"), onSelect: () => router.push(`${base}/${test.id}`) },
          { label: t("abTests.stop"), onSelect: () => actions.stop(test), hidden: !test.actions.stop },
          {
            label: test.status === "scheduled" ? t("abTests.startNow") : t("abTests.restart"),
            onSelect: () => actions.start(test),
            hidden: !test.actions.start,
          },
          {
            label: t("abTests.repeat"),
            onSelect: () => router.push(`${base}/new?nm=${test.nm_id}`),
            hidden: test.status === "scheduled" || test.status === "running",
          },
          {
            label: test.archived ? t("abTests.unarchive") : t("abTests.archive"),
            onSelect: () => actions.setArchived(test, !test.archived),
            hidden: !test.actions.archive,
          },
          { label: t("abTests.openOnWb"), onSelect: () => window.open(test.wb_url, "_blank", "noopener,noreferrer") },
          { label: t("abTests.delete"), onSelect: () => actions.remove(test), hidden: !test.actions.delete, danger: true },
        ]}
      />
    );

  return (
    <>
      <Card className="hidden md:block">
        <table className="w-full text-sm">
          <thead className="border-b border-neutral-200 text-left text-xs font-medium text-neutral-500">
            <tr>
              <th className="px-5 py-3 font-medium">{t("abTests.colTest")}</th>
              <th className="px-2 py-3 font-medium">{t("abTests.letterA")}</th>
              <th className="px-2 py-3 font-medium">{t("abTests.letterB")}</th>
              <th className="px-3 py-3 font-medium">{t("abTests.colStatus")}</th>
              <th className="px-3 py-3 font-medium">{t("abTests.colStarted")}</th>
              <th className="px-3 py-3 font-medium">{t("abTests.colFinished")}</th>
              <th className="px-3 py-3 font-medium">{t("abTests.colResult")}</th>
              <th className="w-12 px-3 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {tests.map((test) => (
              <tr key={test.id} className="align-top hover:bg-neutral-50/60">
                <td className="max-w-64 px-5 py-4">
                  <Link
                    href={`${base}/${test.id}`}
                    className="font-semibold text-neutral-900 hover:text-accent-700 focus-visible:outline-none focus-visible:underline"
                  >
                    {test.name}
                  </Link>
                  <Meta test={test} t={t} language={language} />
                </td>
                <td className="px-2 py-4">
                  <PhotoThumb src={test.photos.a?.thumb_url} alt={t("abTests.photoA")} crown={crowned(test, "a")} crownLabel={t("abTests.winner")} />
                </td>
                <td className="px-2 py-4">
                  <PhotoThumb src={test.photos.b?.thumb_url} alt={t("abTests.photoB")} crown={crowned(test, "b")} crownLabel={t("abTests.winner")} />
                </td>
                <td className="px-3 py-4">
                  <StatusBadge test={test} t={t} />
                  <Progress value={test.progress} />
                </td>
                <td className="px-3 py-4 text-neutral-800">
                  <Dates test={test} t={t} language={language} which="start" />
                </td>
                <td className="px-3 py-4 text-neutral-800">
                  <Dates test={test} t={t} language={language} which="end" />
                </td>
                <td className="max-w-44 px-3 py-4 text-neutral-800">{resultText(test, t) ?? "—"}</td>
                <td className="px-3 py-3">{menu(test)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="space-y-3 md:hidden">
        {tests.map((test) => (
          <Card key={test.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`${base}/${test.id}`} className="font-semibold text-neutral-900">
                  {test.name}
                </Link>
                <Meta test={test} t={t} language={language} />
              </div>
              {menu(test)}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <PhotoThumb size="md" src={test.photos.a?.thumb_url} alt={t("abTests.photoA")} crown={crowned(test, "a")} crownLabel={t("abTests.winner")} />
              <PhotoThumb size="md" src={test.photos.b?.thumb_url} alt={t("abTests.photoB")} crown={crowned(test, "b")} crownLabel={t("abTests.winner")} />
              <div className="min-w-0 space-y-1 text-sm">
                <StatusBadge test={test} t={t} />
                <Progress value={test.progress} />
                <p className="text-neutral-800">{resultText(test, t) ?? ""}</p>
                <p className="text-xs text-neutral-500">{dateRange(test, t, language)}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
