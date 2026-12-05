"use client";

import { cn } from "@/lib/cn";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { fmt } from "../_lib/format";
import { DURATIONS, MAX_DAYS, MIN_DAYS, ROTATIONS, type Draft } from "../_lib/draft";

type Choice<T> = { value: T; label: string };

function ChoiceChips<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-9 min-w-10 rounded-lg border px-3 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500",
              active
                ? "border-accent-600 bg-accent-50 text-accent-700"
                : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

type Props = {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  t: (key: string) => string;
};

/** Start, duration, photo switch period, view limit, winner and notes. */
export function TestSettingsFields({ draft, onChange, t }: Props) {
  const durationOptions: Choice<string>[] = [
    ...DURATIONS.map((days) => ({ value: String(days), label: String(days) })),
    { value: "custom", label: t("abTests.durationCustom") },
  ];
  const durationValue = draft.customDuration ? "custom" : String(draft.duration);

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium text-neutral-800">{t("abTests.startLabel")}</p>
        <ChoiceChips
          label={t("abTests.startLabel")}
          value={draft.startMode}
          onChange={(startMode) => onChange({ startMode })}
          options={[
            { value: "now", label: t("abTests.startNowOption") },
            { value: "later", label: t("abTests.startLaterOption") },
          ]}
        />
        {draft.startMode === "later" && (
          <Field label={t("abTests.startAtLabel")} htmlFor="ab-start" className="pt-1 sm:max-w-64">
            <Input
              id="ab-start"
              type="datetime-local"
              value={draft.startAt}
              onChange={(e) => onChange({ startAt: e.target.value })}
            />
          </Field>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-neutral-800">{t("abTests.durationLabel")}</p>
        <ChoiceChips
          label={t("abTests.durationLabel")}
          value={durationValue}
          options={durationOptions}
          onChange={(value) =>
            value === "custom"
              ? onChange({ customDuration: true })
              : onChange({ customDuration: false, duration: Number(value) })
          }
        />
        {draft.customDuration && (
          <Field label={t("abTests.durationCustomLabel")} htmlFor="ab-days" className="pt-1 sm:max-w-48">
            <Input
              id="ab-days"
              type="number"
              min={MIN_DAYS}
              max={MAX_DAYS}
              value={Number.isNaN(draft.duration) ? "" : draft.duration}
              onChange={(e) => onChange({ duration: e.target.valueAsNumber })}
            />
          </Field>
        )}
        <p className="text-xs text-neutral-500">{t("abTests.durationHint")}</p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-neutral-800">{t("abTests.rotationLabel")}</p>
        <ChoiceChips
          label={t("abTests.rotationLabel")}
          value={draft.rotation}
          onChange={(rotation) => onChange({ rotation })}
          options={ROTATIONS.map((n) => ({ value: n, label: fmt(t("abTests.rotationOption"), { n }) }))}
        />
        <p className="text-xs text-neutral-500">{t("abTests.rotationHint")}</p>
      </div>

      <Field label={t("abTests.maxViewsLabel")} htmlFor="ab-max-views" hint={t("abTests.maxViewsHint")} className="sm:max-w-sm">
        <Input
          id="ab-max-views"
          type="number"
          min={0}
          step={100}
          inputMode="numeric"
          value={draft.maxViews}
          onChange={(e) => onChange({ maxViews: e.target.value })}
        />
      </Field>

      <div className="flex items-start justify-between gap-4 rounded-lg bg-neutral-50 px-4 py-3">
        <div>
          <p className="text-sm font-medium text-neutral-800">{t("abTests.applyWinnerLabel")}</p>
          <p className="mt-0.5 text-xs text-neutral-500">{t("abTests.applyWinnerHint")}</p>
        </div>
        <Switch
          tone="accent"
          checked={draft.applyWinner}
          onChange={(applyWinner) => onChange({ applyWinner })}
          label={t("abTests.applyWinnerLabel")}
          className="mt-0.5"
        />
      </div>

      <Field label={t("abTests.noteLabel")} htmlFor="ab-note">
        <Textarea
          id="ab-note"
          value={draft.note}
          maxLength={2000}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder={t("abTests.notePlaceholder")}
        />
      </Field>
    </div>
  );
}
