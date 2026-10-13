"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/Button";

const STORAGE_KEY = "reanswer-cookie-consent";

export default function CookieBanner() {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // "true" = accepted, "declined" = declined; either way the choice is remembered.
    if (localStorage.getItem(STORAGE_KEY)) return;
    const timer = setTimeout(() => setIsVisible(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  const choose = (value: "true" | "declined") => {
    localStorage.setItem(STORAGE_KEY, value);
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div
      role="region"
      aria-label={t("cookie.title")}
      className="fixed inset-x-4 bottom-4 z-50 rounded-xl border border-neutral-200 bg-white p-4 shadow-lg animate-fade-in md:left-auto md:right-6 md:bottom-6 md:max-w-sm"
    >
      <p className="text-sm text-neutral-700">
        {t("cookie.text")}{" "}
        <Link href="/privacy" className="text-brand-600 underline underline-offset-2">
          {t("common.privacyPolicy")}
        </Link>
        .
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => choose("declined")}>
          {t("cookie.dismiss")}
        </Button>
        <Button size="sm" onClick={() => choose("true")}>
          {t("cookie.accept")}
        </Button>
      </div>
    </div>
  );
}
