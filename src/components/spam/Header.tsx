"use client";

import Link from "next/link";
import { Megaphone } from "lucide-react";
import FlagSwitcher from "@/components/ui/FlagSwitcher";
import { useScrolled } from "@/hooks/useScrolled";
import { checkIsSpamApp } from "@/lib/isSpamApp";

type HeaderProps = {
  t: (key: string) => string;
  toggleLanguage: () => void;
  isAuthenticated: boolean;
  registerHref: string;
};

export default function Header({
  t,
  toggleLanguage,
  isAuthenticated,
  registerHref,
}: HeaderProps) {
  const scrolled = useScrolled(10);

  return (
    <header
      className={`site-header ${
        scrolled ? "scrolled" : ""
      } sticky top-0 z-[1000] w-full bg-white border-b border-neutral-100`}
    >
      <div className="header-container mx-auto flex max-w-[1200px] items-center justify-between gap-5 px-4 py-5 lg:px-8">
        <div className="flex items-center gap-2">
          <div className="hidden min-[400px]:flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 shadow-lg">
            <Megaphone size={20} className="text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-neutral-900">
            reSpam
          </span>
        </div>

        <div className="header-cta flex items-center justify-end gap-4">
          <button
            onClick={toggleLanguage}
            className="flex items-center justify-center rounded-xl p-1.5 transition-colors hover:bg-neutral-100 cursor-pointer"
            aria-label={t("landing.toggleLanguage")}
            title={t("landing.toggleLanguage")}
          >
            <FlagSwitcher />
          </button>
          {isAuthenticated ? (
            <Link
              href={checkIsSpamApp() ? "/dashboard" : "/spam/dashboard"}
              className="btn-get-consultation inline-flex items-center justify-center rounded-xl border-2 border-brand-950 bg-brand-950 px-6 py-3 text-[0.95rem] font-semibold text-white shadow-sm transition duration-200 hover:border-brand-600 hover:bg-brand-600"
            >
              {t("common.dashboard")}
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden text-sm font-semibold text-neutral-600 transition-colors hover:text-brand-600 sm:block"
              >
                {t("common.login")}
              </Link>
              <Link
                href={registerHref}
                className="btn-get-consultation inline-flex items-center justify-center rounded-xl border-2 border-brand-950 bg-brand-950 px-4 sm:px-6 py-3 text-[0.95rem] font-semibold text-white shadow-sm transition duration-200 hover:border-brand-600 hover:bg-brand-600"
              >
                {t("common.signUp")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
