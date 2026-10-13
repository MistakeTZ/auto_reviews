"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { checkIsSpamApp } from "@/lib/isSpamApp";

type OtherServicesSectionProps = {
  t: (key: string) => string;
  isAuthenticated: boolean;
  targetService?: "reanswer" | "respam";
};

export default function OtherServicesSection({
  t,
  isAuthenticated,
  targetService = "respam",
}: OtherServicesSectionProps) {
  const isReSpam = targetService === "respam";

  const titleKey = isReSpam ? "landing.otherServicesReSpamTitle" : "landing.otherServicesReAnswerTitle";
  const descKey = isReSpam ? "landing.otherServicesReSpamDesc" : "landing.otherServicesReAnswerDesc";
  const ctaKey = isReSpam ? "landing.otherServicesCta" : "landing.otherServicesReAnswerCta";
  const subtitleKey = isReSpam ? "landing.otherServicesSubtitle" : "landing.otherServicesReAnswerSubtitle";

  const isSpamApp = checkIsSpamApp();
  const mainDomain = "https://reanswer.ru";
  const spamDomain = "https://spam.reanswer.ru";

  let href = "";
  if (isSpamApp) {
    href = isReSpam
      ? (isAuthenticated ? "/dashboard" : "/")
      : mainDomain;
  } else {
    href = isReSpam
      ? spamDomain
      : (isAuthenticated ? "/dashboard" : "/");
  }

  const imageSrcSm = isReSpam ? "/spam_sm.webp" : "/dashboard_sm.webp";
  const imageSrcMd = isReSpam ? "/spam_md.webp" : "/dashboard_md.webp";
  const imageAlt = isReSpam ? "reSpam Dashboard" : "reAnswer Dashboard";

  return (
    <section
      className="other-services-section bg-white px-4 py-16 lg:px-8 lg:py-20"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "700px",
      }}
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-10 text-center">
          <span className="mb-3 inline-block text-[0.78rem] font-bold text-brand-600">
            {t("landing.otherServices")}
          </span>
          <h2 className="m-0 text-[clamp(1.8rem,3.2vw,2.5rem)] font-bold leading-[1.2] tracking-[-0.5px] text-brand-950">
            {t("landing.otherServicesTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-[760px] text-[1rem] font-medium leading-[1.7] text-neutral-600">
            {t(subtitleKey)}
          </p>
        </div>

        <div
          className="mx-auto max-w-[960px] rounded-2xl border border-[rgba(37,48,217,0.2)] bg-brand-950 p-6 text-white shadow-sm lg:p-8"
        >
          <div className="flex flex-col gap-6 md:flex-row md:items-center">
            {/* Left side: small image */}
            <div className="w-full md:w-[240px] lg:w-[320px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-inner transition duration-300">
              <picture>
                <source media="(max-width: 769px)" srcSet={imageSrcSm} />
                <source media="(min-width: 770px)" srcSet={imageSrcMd} />
                <img
                  src={imageSrcMd}
                  alt={imageAlt}
                  className="h-full w-full object-cover"
                />
              </picture>
            </div>

            {/* Right side: description & button */}
            <div className="flex-1 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-[520px]">
                <h3 className="m-0 text-[1.4rem] lg:text-[1.6rem] font-bold leading-[1.25] tracking-[-0.3px]">
                  {t(titleKey)}
                </h3>
                <p className="mt-3 text-[0.95rem] lg:text-[1rem] font-medium leading-[1.7] text-white/85">
                  {t(descKey)}
                </p>
              </div>

              <Link
                href={href}
                className="inline-flex min-h-[3.25rem] shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-white bg-white px-7 text-[0.98rem] font-bold text-brand-950 transition duration-200 hover:bg-brand-50"
              >
                <span>{t(ctaKey)}</span>
                <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}