import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatConfidence, formatDiff, formatMetric } from "../_lib/format";
import type { Metric } from "../_lib/types";
import { metricTone } from "./VariantCard";

type Lang = "ru" | "en";

/** Full comparison: Метрика / А / Б / Разница / Достоверность. */
export function MetricsTable({
  metrics,
  t,
  language,
  colored,
}: {
  metrics: Metric[];
  t: (key: string) => string;
  language: Lang;
  colored: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("abTests.statsTitle")}</CardTitle>
        <p className="mt-1 text-xs text-neutral-500">{t("abTests.statsHint")}</p>
      </CardHeader>
      <div className="overflow-x-auto">
        <table className="w-full min-w-xl text-sm">
          <thead className="border-b border-neutral-200 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-5 py-3 font-medium">{t("abTests.colMetric")}</th>
              <th className="px-3 py-3 text-right font-medium">{t("abTests.photoA")}</th>
              <th className="px-3 py-3 text-right font-medium">{t("abTests.photoB")}</th>
              <th className="px-3 py-3 text-right font-medium">{t("abTests.colDiff")}</th>
              <th className="px-5 py-3 text-right font-medium">{t("abTests.colConfidence")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {metrics.map((metric) => {
              const rate = metric.kind === "rate";
              return (
                <tr key={metric.key}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-neutral-900">{t(`abTests.metric_${metric.key}`)}</p>
                    {rate && <p className="text-xs text-neutral-500">{t(`abTests.metric_${metric.key}_hint`)}</p>}
                  </td>
                  <td className={cn("px-3 py-3 text-right font-semibold tabular-nums", rate ? metricTone(metric, "a", colored) : "text-neutral-900")}>
                    {formatMetric(metric.key, metric.a, language)}
                  </td>
                  <td className={cn("px-3 py-3 text-right font-semibold tabular-nums", rate ? metricTone(metric, "b", colored) : "text-neutral-900")}>
                    {formatMetric(metric.key, metric.b, language)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-neutral-700">{formatDiff(metric.diff, language)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {rate ? (
                      <span className={metric.significant ? "font-semibold text-emerald-700" : "text-neutral-500"}>
                        {formatConfidence(metric.confidence, language)}
                      </span>
                    ) : (
                      <span className="text-neutral-300">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
