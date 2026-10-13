"use client";

import { Send } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { buttonClasses } from "@/components/ui/Button";

export default function HelpSection() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-base font-semibold text-neutral-900">{t("settings.helpTitle")}</h2>
        <p className="mt-0.5 text-sm text-neutral-500">{t("settings.helpDesc")}</p>
      </div>
      <a
        href="https://t.me/+375259863436"
        target="_blank"
        rel="noreferrer"
        className={buttonClasses({ variant: "outline", className: "shrink-0" })}
      >
        <Send size={14} />
        {t("settings.writeToSupport")}
      </a>
    </div>
  );
}
