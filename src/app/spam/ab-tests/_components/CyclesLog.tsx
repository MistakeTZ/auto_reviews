"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { fmt, formatDate, formatInt, formatMoney, formatTime, variantLetter } from "../_lib/format";
import type { AbTestDetails } from "../_lib/types";

/** Every period one photo was in the card, with the ad stats credited to it. */
export function CyclesLog({ test, t, language }: { test: AbTestDetails; t: (key: string) => string; language: "ru" | "en" }) {
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{t("abTests.cyclesTitle")}</CardTitle>
          <p className="mt-1 text-xs text-neutral-500">{t("abTests.cyclesHint")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? t("abTests.hideCycles") : t("abTests.showCycles")}
        </Button>
      </CardHeader>
      {open &&
        (test.cycles.length === 0 ? (
          <EmptyState title={t("abTests.cyclesEmpty")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-xl text-sm">
              <thead className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <tr>
                  <th className="px-5 py-3 font-medium">{t("abTests.cyclePeriod")}</th>
                  <th className="px-3 py-3 font-medium">{t("abTests.cyclePhoto")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("abTests.metric_views")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("abTests.metric_clicks")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("abTests.metric_atbs")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("abTests.metric_orders")}</th>
                  <th className="px-5 py-3 text-right font-medium">{t("abTests.metric_spend")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 tabular-nums">
                {test.cycles.map((cycle) => (
                  <tr key={cycle.id}>
                    <td className="px-5 py-2 text-neutral-700">
                      {formatDate(cycle.started_at, language)}, {formatTime(cycle.started_at, language)}–{formatTime(cycle.ended_at, language)}
                    </td>
                    <td className="px-3 py-2 font-medium text-neutral-900">{variantLetter(cycle.variant, t)}</td>
                    <td className="px-3 py-2 text-right">{formatInt(cycle.views, language)}</td>
                    <td className="px-3 py-2 text-right">{formatInt(cycle.clicks, language)}</td>
                    <td className="px-3 py-2 text-right">{formatInt(cycle.atbs, language)}</td>
                    <td className="px-3 py-2 text-right">{formatInt(cycle.orders, language)}</td>
                    <td className="px-5 py-2 text-right">{formatMoney(cycle.spend, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {test.cycles_total > test.cycles.length && (
              <p className="px-5 py-3 text-xs text-neutral-500">
                {fmt(t("abTests.cyclesShown"), { n: test.cycles.length, total: test.cycles_total })}
              </p>
            )}
          </div>
        ))}
    </Card>
  );
}
