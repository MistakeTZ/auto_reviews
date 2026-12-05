import { Loader2, Megaphone } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { fmt } from "../_lib/format";
import type { ProductDetails } from "../_lib/types";

/** Ad campaigns of the chosen product: the test counts views and clicks from them. */
export function CampaignsInfo({ details, loading, t }: { details: ProductDetails | null; loading: boolean; t: (key: string) => string }) {
  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-neutral-500">
        <Loader2 size={14} className="animate-spin" aria-hidden />
        {t("common.loading")}
      </p>
    );
  }
  if (!details) return null;

  const hasActive = details.campaigns.some((c) => c.active);
  return (
    <div className="space-y-2 rounded-lg bg-neutral-50 px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-medium text-neutral-800">
        <Megaphone size={16} className="text-neutral-500" aria-hidden />
        {t("abTests.campaignsTitle")}
      </p>
      {details.campaigns_error ? (
        <p className="text-sm text-amber-800">{fmt(t("abTests.campaignsError"), { error: details.campaigns_error })}</p>
      ) : (
        <>
          {details.campaigns.length > 0 && (
            <ul className="space-y-1">
              {details.campaigns.map((campaign) => (
                <li key={campaign.id} className="flex items-center justify-between gap-3 text-sm text-neutral-700">
                  <span className="truncate">{campaign.name}</span>
                  <Badge tone={campaign.active ? "success" : "neutral"}>
                    {campaign.active ? t("abTests.campaignActive") : t("abTests.campaignPaused")}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          {hasActive ? (
            <p className="text-xs text-neutral-500">{t("abTests.campaignsHint")}</p>
          ) : (
            <p className="text-sm text-amber-800">{t("abTests.campaignsNone")}</p>
          )}
        </>
      )}
    </div>
  );
}
