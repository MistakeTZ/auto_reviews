"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Feedback";
import { abFetch, errorText } from "../_lib/api";
import { durationValid, MAX_DAYS, MIN_DAYS, toLocalInput } from "../_lib/draft";
import { toPayload, withGone, type Selection } from "../_lib/campaigns";
import type { AbTestDetails, Campaign, ProductDetails } from "../_lib/types";
import { CampaignsInfo } from "./CampaignsInfo";

type Props = {
  test: AbTestDetails;
  jwt: string | null;
  t: (key: string) => string;
  onClose: () => void;
  onSaved: (test: AbTestDetails) => void;
};

function initialSelection(test: AbTestDetails): Selection {
  if (test.campaigns) return test.campaigns.map((c) => c.id);
  // A running test counts the campaigns it started with, even if new ones appeared since.
  return test.status === "running" ? test.campaign_ids : null;
}

const selectionKey = (selection: Selection) => (selection === null ? "all" : [...selection].sort((a, b) => a - b).join(","));

/** Name and notes always; start, duration, campaigns and the winner rule while the test is not over. */
export function EditTestModal({ test, jwt, t, onClose, onSaved }: Props) {
  const isOpen = test.status === "scheduled" || test.status === "running";
  const [name, setName] = useState(test.name);
  const [note, setNote] = useState(test.note ?? "");
  const [applyWinner, setApplyWinner] = useState(test.apply_winner);
  const [duration, setDuration] = useState(test.duration_days);
  const [startAt, setStartAt] = useState(test.start_at ? toLocalInput(new Date(test.start_at)) : "");
  const [selection, setSelection] = useState<Selection>(() => initialSelection(test));
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);
  const [campaignsLoading, setCampaignsLoading] = useState(test.actions.edit_campaigns);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!test.actions.edit_campaigns) return;
    let alive = true;
    abFetch<ProductDetails>(jwt, `/products/${test.nm_id}`)
      .then((data) => {
        if (!alive) return;
        setCampaigns(withGone(data.campaigns, test.campaigns));
        setCampaignsError(data.campaigns_error);
      })
      .catch((e) => alive && setCampaignsError(errorText(e, t)))
      .finally(() => alive && setCampaignsLoading(false));
    return () => {
      alive = false;
    };
  }, [jwt, t, test.actions.edit_campaigns, test.nm_id, test.campaigns]);

  const save = async () => {
    setError("");
    if (!name.trim()) {
      setError(t("abTests.nameRequired"));
      return;
    }
    const body: Record<string, unknown> = { name: name.trim(), note };
    if (isOpen) body.apply_winner = applyWinner;
    if ((test.actions.edit_schedule || test.actions.extend) && duration !== test.duration_days) {
      if (!durationValid(duration)) {
        setError(t("abTests.durationInvalid"));
        return;
      }
      body.duration_days = duration;
    }
    if (test.actions.edit_schedule && startAt) {
      const date = new Date(startAt);
      if (Number.isNaN(date.getTime())) {
        setError(t("abTests.startAtInvalid"));
        return;
      }
      body.start_at = date.toISOString();
    }
    if (campaigns && !campaignsError && selectionKey(selection) !== selectionKey(initialSelection(test))) {
      if (selection !== null && selection.length === 0) {
        setError(t("abTests.campaignsPickNone"));
        return;
      }
      // A running test needs the exact list; before the start "all" is worked out at launch.
      const ids = selection ?? (test.status === "running" ? campaigns.filter((c) => !c.gone).map((c) => c.id) : null);
      body.campaigns = ids === null ? null : toPayload(ids, campaigns);
    }
    setSaving(true);
    try {
      const updated = await abFetch<AbTestDetails>(jwt, `/${test.id}`, { method: "PATCH", body: JSON.stringify(body) });
      toast.success(t("common.saved"));
      onSaved(updated);
    } catch (e) {
      setError(errorText(e, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t("abTests.settingsTitle")}
      closeLabel={t("common.close")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="accent" loading={saving} onClick={save}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t("abTests.nameLabel")} htmlFor="ab-edit-name">
          <Input id="ab-edit-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </Field>
        {test.actions.edit_schedule && (
          <Field label={t("abTests.startAtLabel")} htmlFor="ab-edit-start">
            <Input id="ab-edit-start" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
          </Field>
        )}
        {(test.actions.edit_schedule || test.actions.extend) && (
          <Field label={t("abTests.durationCustomLabel")} htmlFor="ab-edit-days" hint={t("abTests.durationHint")}>
            <Input
              id="ab-edit-days"
              type="number"
              min={MIN_DAYS}
              max={MAX_DAYS}
              value={Number.isNaN(duration) ? "" : duration}
              onChange={(e) => setDuration(e.target.valueAsNumber)}
            />
          </Field>
        )}
        {test.actions.edit_campaigns && (
          <CampaignsInfo
            campaigns={campaigns}
            error={campaignsError}
            loading={campaignsLoading}
            selection={selection}
            onChange={setSelection}
            t={t}
            note={test.status === "running" ? t("abTests.campaignsEditNote") : undefined}
          />
        )}
        {isOpen && (
          <div className="flex items-start justify-between gap-4 rounded-lg bg-neutral-50 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-neutral-800">{t("abTests.applyWinnerLabel")}</p>
              <p className="mt-0.5 text-xs text-neutral-500">{t("abTests.applyWinnerHint")}</p>
            </div>
            <Switch tone="accent" checked={applyWinner} onChange={setApplyWinner} label={t("abTests.applyWinnerLabel")} />
          </div>
        )}
        <Field label={t("abTests.noteLabel")} htmlFor="ab-edit-note">
          <Textarea id="ab-edit-note" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}
