import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatHours, formatInt, formatMetric } from "../_lib/format";
import type { AbTestDetails, Metric, MetricKey, Variant } from "../_lib/types";
import { PhotoThumb } from "./PhotoThumb";

type Lang = "ru" | "en";

const SHOWN: MetricKey[] = ["views", "clicks", "ctr", "atbs", "orders"];

/** Colour of a rate for this photo: green if reliably better, red if reliably worse. */
export function metricTone(metric: Metric, variant: Variant, colored: boolean): string {
  if (!colored || !metric.better) return "text-neutral-900";
  return metric.better === variant ? "text-emerald-700" : "text-red-600";
}

type VariantCardProps = {
  test: AbTestDetails;
  variant: Variant;
  t: (key: string) => string;
  language: Lang;
  /** Results are final: highlight better and worse numbers like WB does. */
  colored: boolean;
};

export function VariantCard({ test, variant, t, language, colored }: VariantCardProps) {
  const photo = test.photos[variant];
  const winner = colored && test.verdict.kind === "winner" && test.verdict.winner === variant;
  // Only a reliable interim lead earns the badge; a noisy one is explained in the banner instead.
  const leader = test.status === "running" && test.verdict.kind === "winner" && test.verdict.winner === variant;
  const inCard = (test.status === "running" ? test.current_variant : test.photo_in_card) === variant;
  const byKey = new Map(test.metrics.map((m) => [m.key, m]));
  const totals = test.totals[variant];

  return (
    <Card className={cn(winner && "border-emerald-500")}>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-semibold text-neutral-900">
            {variant === "a" ? t("abTests.variantA") : t("abTests.variantB")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {winner && <Badge tone="success">{t("abTests.winner")}</Badge>}
            {leader && <Badge tone="accent">{t("abTests.leader")}</Badge>}
            {inCard && <Badge tone="neutral">{t("abTests.inCard")}</Badge>}
          </div>
        </div>
        <PhotoThumb
          size="fill"
          src={photo?.url}
          alt={variant === "a" ? t("abTests.photoA") : t("abTests.photoB")}
          crown={winner}
          crownLabel={t("abTests.winner")}
          className="mx-auto max-w-64"
        />
        <dl className="divide-y divide-neutral-100 text-sm">
          {SHOWN.map((key) => {
            const metric = byKey.get(key);
            if (!metric) return null;
            return (
              <div key={key} className="flex items-center justify-between gap-3 py-2">
                <dt className="text-neutral-500">{t(`abTests.metric_${key}`)}</dt>
                <dd className={cn("font-semibold tabular-nums", metric.kind === "rate" ? metricTone(metric, variant, colored) : "text-neutral-900")}>
                  {formatMetric(key, metric[variant], language)}
                </dd>
              </div>
            );
          })}
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-neutral-500">{t("abTests.timeInCard")}</dt>
            <dd className="font-semibold tabular-nums text-neutral-900">
              {totals.seconds ? formatHours(totals.seconds, t) : formatInt(0, language)}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
