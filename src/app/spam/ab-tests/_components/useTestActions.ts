"use client";

import { useState } from "react";
import { confirmDialog, toast } from "@/components/ui/Feedback";
import { abFetch, errorText } from "../_lib/api";
import { fmt, variantLetter } from "../_lib/format";
import type { AbTestDetails, AbTestSummary, Variant } from "../_lib/types";

type Options = {
  token: string | null;
  t: (key: string) => string;
  /** Called with the updated test after any change. */
  onChanged: (test: AbTestDetails) => void;
  onDeleted: (id: number) => void;
};

/** Stop / start / archive / delete / put a photo, with confirmations and toasts. Shared by the list and the test page. */
export function useTestActions({ token, t, onChanged, onDeleted }: Options) {
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, request: () => Promise<AbTestDetails | null>, success: string) => {
    setBusy(key);
    try {
      const result = await request();
      if (result) onChanged(result);
      toast.success(success);
    } catch (error) {
      toast.error(errorText(error, t));
    } finally {
      setBusy(null);
    }
  };

  const post = (id: number, path: string, body?: object) =>
    abFetch<AbTestDetails>(token, `/${id}${path}`, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    });

  const stop = async (test: AbTestSummary) => {
    const notStarted = test.status === "scheduled" && !test.starting;
    const ok = await confirmDialog({
      title: t("abTests.stopTitle"),
      description: notStarted ? t("abTests.stopScheduledText") : t("abTests.stopText"),
      confirmLabel: t("abTests.stop"),
      danger: true,
    });
    if (!ok) return;
    await run(`${test.id}:stop`, () => post(test.id, "/stop"), notStarted ? t("abTests.toastStopped") : t("abTests.toastStopping"));
  };

  const start = async (test: AbTestSummary) => {
    if (test.status !== "scheduled") {
      const ok = await confirmDialog({
        title: t("abTests.restartTitle"),
        description: t("abTests.restartText"),
        confirmLabel: t("abTests.restart"),
      });
      if (!ok) return;
    }
    await run(`${test.id}:start`, () => post(test.id, "/start"), t("abTests.toastStarting"));
  };

  const setArchived = (test: AbTestSummary, archived: boolean) =>
    run(
      `${test.id}:archive`,
      () =>
        abFetch<AbTestDetails>(token, `/${test.id}`, {
          method: "PATCH",
          body: JSON.stringify({ archived }),
        }),
      archived ? t("abTests.toastArchived") : t("abTests.toastUnarchived"),
    );

  const remove = async (test: AbTestSummary) => {
    const ok = await confirmDialog({
      title: t("abTests.deleteTitle"),
      description: t("abTests.deleteText"),
      danger: true,
    });
    if (!ok) return;
    await run(
      `${test.id}:delete`,
      async () => {
        await abFetch(token, `/${test.id}`, { method: "DELETE" });
        onDeleted(test.id);
        return null;
      },
      t("abTests.toastDeleted"),
    );
  };

  const apply = (test: AbTestSummary, variant: Variant) =>
    run(
      `${test.id}:apply`,
      () => post(test.id, "/apply", { variant }),
      test.pending_photo && variant === test.photo_in_card
        ? fmt(t("abTests.cardPhotoNow"), { v: variantLetter(variant, t) })
        : t("abTests.toastApplying"),
    );

  const isBusy = (id: number, action?: string) =>
    busy !== null && (action ? busy === `${id}:${action}` : busy.startsWith(`${id}:`));

  return { stop, start, setArchived, remove, apply, isBusy };
}
