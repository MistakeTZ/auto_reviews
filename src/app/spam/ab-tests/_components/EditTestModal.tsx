"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Feedback";
import { abFetch, errorText } from "../_lib/api";
import { durationValid, MAX_DAYS, MIN_DAYS, toLocalInput } from "../_lib/draft";
import type { AbTestDetails } from "../_lib/types";

type Props = {
  test: AbTestDetails;
  jwt: string | null;
  t: (key: string) => string;
  onClose: () => void;
  onSaved: (test: AbTestDetails) => void;
};

/** Name and notes always; start, duration and the winner rule while the test is not over. */
export function EditTestModal({ test, jwt, t, onClose, onSaved }: Props) {
  const isOpen = test.status === "scheduled" || test.status === "running";
  const [name, setName] = useState(test.name);
  const [note, setNote] = useState(test.note ?? "");
  const [applyWinner, setApplyWinner] = useState(test.apply_winner);
  const [duration, setDuration] = useState(test.duration_days);
  const [startAt, setStartAt] = useState(test.start_at ? toLocalInput(new Date(test.start_at)) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
