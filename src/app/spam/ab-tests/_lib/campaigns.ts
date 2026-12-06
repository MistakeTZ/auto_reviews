import type { Campaign, PickedCampaign } from "./types";

/** null = every campaign with the product. */
export type Selection = number[] | null;

export function isPicked(selection: Selection, id: number): boolean {
  return selection === null || selection.includes(id);
}

/** Toggle one campaign; picking all of them again goes back to "all". */
export function toggle(selection: Selection, id: number, campaigns: Campaign[]): Selection {
  const current = selection ?? campaigns.map((c) => c.id);
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  const all = campaigns.length > 0 && campaigns.every((c) => next.includes(c.id)) && next.length === campaigns.length;
  return all ? null : next;
}

export function pickedCampaigns(selection: Selection, campaigns: Campaign[]): Campaign[] {
  return campaigns.filter((c) => isPicked(selection, c.id));
}

/** What the API stores: names are kept so the test page can show them later. */
export function toPayload(selection: number[], campaigns: Campaign[]): PickedCampaign[] {
  return selection.map((id) => ({ id, name: campaigns.find((c) => c.id === id)?.name ?? "" }));
}

/**
 * Campaigns to show in the settings of an existing test: the product's ones plus
 * picked ones the product no longer has (they cannot be counted any more).
 */
export function withGone(campaigns: Campaign[], picked: PickedCampaign[] | null): Campaign[] {
  const gone = (picked ?? [])
    .filter((p) => !campaigns.some((c) => c.id === p.id))
    .map((p) => ({ id: p.id, name: p.name || `#${p.id}`, status: 0, active: false, gone: true }));
  return [...campaigns, ...gone];
}
