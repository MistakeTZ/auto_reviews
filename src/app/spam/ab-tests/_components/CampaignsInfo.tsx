import { Loader2, Megaphone } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { fmt } from "../_lib/format";
import { isPicked, pickedCampaigns, toggle, type Selection } from "../_lib/campaigns";
import type { Campaign } from "../_lib/types";

type Props = {
  campaigns: Campaign[] | null;
  error: string | null;
  loading: boolean;
  selection: Selection;
  onChange: (selection: Selection) => void;
  t: (key: string) => string;
  /** Extra line under the list, e.g. what happens to a running test. */
  note?: string;
};

/** Ad campaigns of the product: the seller picks which ones the test counts views and clicks from. */
export function CampaignsInfo({ campaigns, error, loading, selection, onChange, t, note }: Props) {
  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-neutral-500">
        <Loader2 size={14} className="animate-spin" aria-hidden />
        {t("common.loading")}
      </p>
    );
  }
  if (!campaigns && !error) return null;

  const list = campaigns ?? [];
  const picked = pickedCampaigns(selection, list);
  const hasActive = list.some((c) => c.active);
  let warning: string | null = null;
  if (!hasActive) warning = t("abTests.campaignsNone");
  else if (picked.length === 0) warning = t("abTests.campaignsPickNone");
  else if (!picked.some((c) => c.active)) warning = t("abTests.campaignsPickedPaused");

  return (
    <div className="space-y-2 rounded-lg bg-neutral-50 px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-medium text-neutral-800">
        <Megaphone size={16} className="text-neutral-500" aria-hidden />
        {t("abTests.campaignsTitle")}
      </p>
      {error ? (
        <p className="text-sm text-amber-800">{fmt(t("abTests.campaignsError"), { error })}</p>
      ) : (
        <>
          {list.length > 0 && (
            <>
              <p className="text-xs text-neutral-500">{t("abTests.campaignsPickHint")}</p>
              <ul className="space-y-0.5">
                {list.map((campaign) => (
                  <li key={campaign.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100">
                      <input
                        type="checkbox"
                        checked={isPicked(selection, campaign.id)}
                        onChange={() => onChange(toggle(selection, campaign.id, list.filter((c) => !c.gone)))}
                        className="h-4 w-4 shrink-0 rounded border-neutral-300 accent-accent-600"
                      />
                      <span className="min-w-0 flex-1 truncate">{campaign.name}</span>
                      <Badge tone={campaign.gone ? "warning" : campaign.active ? "success" : "neutral"}>
                        {campaign.gone
                          ? t("abTests.campaignGone")
                          : campaign.active
                            ? t("abTests.campaignActive")
                            : t("abTests.campaignPaused")}
                      </Badge>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          {warning ? (
            <p className="text-sm text-amber-800">{warning}</p>
          ) : (
            note && <p className="text-xs text-neutral-500">{note}</p>
          )}
        </>
      )}
    </div>
  );
}
