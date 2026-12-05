"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Feedback";
import { abFetch, errorText } from "../_lib/api";
import { fmt } from "../_lib/format";
import type { AbAccess } from "../_lib/types";

type AccessCardProps = {
  access: AbAccess;
  jwt: string | null;
  t: (key: string) => string;
  onChange: (access: AbAccess) => void;
};

/** Which WB token the tests use, and a form to add a token with «Контент» + «Продвижение». */
export function AccessCard({ access, jwt, t, onChange }: AccessCardProps) {
  const [editing, setEditing] = useState(!access.ready);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState("");

  const sourceText =
    access.source === "ab"
      ? t("abTests.sourceAb")
      : access.source === "chat"
        ? t("abTests.sourceChat")
        : t("abTests.sourceReanswer");

  const problems: string[] = [];
  if (!access.ready && access.source) {
    const missing = [
      !access.content && t("abTests.scopeContent"),
      !access.promotion && t("abTests.scopePromotion"),
    ].filter(Boolean);
    if (missing.length) problems.push(fmt(t("abTests.accessMissing"), { missing: missing.join(` ${t("abTests.and")} `) }));
    if (access.read_only) problems.push(t("abTests.accessReadOnly"));
    if (access.expired) problems.push(t("abTests.accessExpired"));
  }

  const save = async (token: string) => {
    setSaving(token ? "save" : "remove");
    setError("");
    try {
      const next = await abFetch<AbAccess>(jwt, "/access", {
        method: "PUT",
        body: JSON.stringify({ token }),
      });
      onChange(next);
      setValue("");
      setEditing(!next.ready);
      toast.success(token ? t("abTests.tokenSaved") : t("abTests.tokenRemoved"));
    } catch (e) {
      const message = errorText(e, t);
      if (token) setError(message);
      else toast.error(message);
    } finally {
      setSaving(null);
    }
  };

  if (access.ready && !editing) {
    return (
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-3 text-sm text-neutral-600">
          <KeyRound size={18} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
          {fmt(t("abTests.accessReady"), { source: sourceText })}
        </p>
        <div className="flex shrink-0 gap-2">
          {access.own_token && (
            <Button variant="ghost" size="sm" loading={saving === "remove"} onClick={() => save("")}>
              {t("abTests.removeToken")}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            {t("abTests.changeToken")}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("abTests.accessTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-neutral-600">{t("abTests.accessNeeded")}</p>
        {access.cabinet === "ozon" && !access.ready && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{t("abTests.accessOzon")}</p>
        )}
        {problems.length > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{problems.join(" ")}</p>
        )}
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-start"
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) save(value.trim());
          }}
        >
          <Field
            label={t("abTests.tokenLabel")}
            htmlFor="ab-token"
            hint={t("abTests.tokenHint")}
            error={error || undefined}
            className="flex-1"
          >
            <Input
              id="ab-token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={t("abTests.tokenPlaceholder")}
              aria-invalid={!!error}
            />
          </Field>
          <div className="flex gap-2 sm:pt-7">
            <Button type="submit" variant="accent" loading={saving === "save"} disabled={!value.trim()}>
              {t("abTests.saveToken")}
            </Button>
            {access.ready && (
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setError("");
                }}
              >
                {t("common.cancel")}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
