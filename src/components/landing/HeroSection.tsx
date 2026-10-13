"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

type HeroSectionProps = {
  t: (key: string) => string;
  isAuthenticated: boolean;
  registerHref: string;
};

export default function HeroSection({
  t,
  isAuthenticated,
  registerHref,
}: HeroSectionProps) {
  return (
    <section className="hero-section overflow-hidden bg-neutral-50 px-4 py-12 lg:px-8">
      <div className="hero-container mx-auto flex max-w-[1200px] flex-col items-center gap-8 lg:flex-row lg:gap-16">
        <div className="hero-content flex flex-1 flex-col items-center lg:items-start">
          <h1
            className="text-center lg:text-left hero-headline mb-6 max-w-[22ch] text-[clamp(2rem,4.7vw,3.4rem)] font-bold leading-[1.1] tracking-[-1px] text-brand-950"
          >
            {t("landing.titlePrefix")}
            <span className="relative inline-block" style={{ color: "#f62cc4" }}>
              {t("landing.titleHighlight")}
            </span>
            {t("landing.titleSuffix")}
          </h1>

          <p
            className="text-center lg:text-left hero-subheadline mb-10 max-w-[90%] text-[clamp(1rem,1.8vw,1.125rem)] leading-[1.6] text-neutral-600 lg:max-w-none"
          >
            {t("landing.subtitle")}
          </p>

          <div
            className="hero-buttons flex w-full flex-col gap-5 items-center lg:items-start xl:flex-row"
          >
            <div className="flex flex-col gap-4 sm:flex-row w-full sm:w-auto">
              <Link
                href={isAuthenticated ? "/dashboard" : registerHref}
                className="btn-primary inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border-2 border-brand-950 bg-brand-950 px-7 text-[0.98rem] font-bold tracking-[0.01em] text-white shadow-sm transition duration-200 hover:border-brand-600 hover:bg-brand-600 active:translate-y-0 active:shadow-none shrink-0"
              >
                {isAuthenticated
                  ? t("common.dashboard")
                  : t("landing.getStarted")}
                <ArrowRight size={18} className="ml-2" />
              </Link>
              <Link
                href="#demo"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border-2 border-brand-950 bg-transparent px-7 text-[0.98rem] font-bold tracking-[0.01em] text-brand-950 transition duration-200 hover:bg-[rgba(10,25,47,0.06)] active:translate-y-0 active:shadow-none shrink-0"
              >
                {t("landing.viewDemo")}
              </Link>
            </div>
            {/* Safe Sandbox Highlight Badge */}
            <div className="flex items-center gap-3 bg-white border border-[rgba(10,25,47,0.08)] rounded-xl p-3 max-w-[340px] shadow-sm select-none hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[rgba(37,48,217,0.08)] text-brand-500 shrink-0 font-bold text-xs shadow-sm">
                🛡️
              </div>
              <div className="text-left">
                <span className="block text-xs font-bold text-brand-950 leading-none mb-1">
                  {t("landing.sandboxTitle")}
                </span>
                <span className="text-xs font-semibold text-neutral-600 leading-tight block">
                  {t("landing.sandboxDesc")}
                </span>
              </div>
            </div>
          </div>

          <p
            className="mt-6 text-center text-sm font-medium text-neutral-600 lg:text-left"
          >
            {t("landing.heroBottomLine")}
          </p>
        </div>

        <div
          className="hero-visual flex flex-1 justify-center lg:justify-end"
        >
          <div className="image-container w-full max-w-[550px] overflow-hidden rounded-2xl shadow-sm">
            <picture>
              <source media="(max-width: 769px)" srcSet="/dashboard_sm.webp" />
              <source media="(min-width: 770px)" srcSet="/dashboard_md.webp" />
              <img
                src="/dashboard_md.webp"
                alt={t("landing.heroImageAlt")}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </picture>
          </div>
        </div>
      </div>
    </section>
  );
}
