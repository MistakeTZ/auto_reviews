"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { checkIsSpamApp } from "@/lib/isSpamApp";

type PricingSectionProps = {
  t: (key: string) => string;
  isAuthenticated: boolean;
  registerHref: string;
};

const SPAM_PRICING_PLANS = [
  {
    titleKey: "spamLanding.pricingTrialTitle",
    priceKey: "spamLanding.pricingTrialPrice",
    descKey: "spamLanding.pricingTrialDesc",
    periodKey: "spamLanding.pricingTrialPeriod",
    featureKeys: [
      "spamLanding.pricingTrialFeature1",
      "spamLanding.pricingTrialFeature2",
      "spamLanding.pricingTrialFeature3",
    ],
    isPopular: false,
    isProfitable: false,
    href: "register",
  },
  {
    titleKey: "spamLanding.pricingPremiumTitle",
    priceKey: "spamLanding.pricingPremiumPrice",
    descKey: "spamLanding.pricingPremiumDesc",
    periodKey: "spamLanding.pricingPremiumPeriod",
    featureKeys: [
      "spamLanding.pricingPremiumFeature1",
      "spamLanding.pricingPremiumFeature2",
      "spamLanding.pricingPremiumFeature3",
    ],
    isPopular: true,
    isProfitable: false,
    href: "tariffs",
  },
  {
    titleKey: "spamLanding.pricingComboTitle",
    priceKey: "spamLanding.pricingComboPrice",
    descKey: "spamLanding.pricingComboDesc",
    periodKey: "spamLanding.pricingComboPeriod",
    featureKeys: [
      "spamLanding.pricingComboFeature1",
      "spamLanding.pricingComboFeature2",
      "spamLanding.pricingComboFeature3",
      "spamLanding.pricingComboFeature4",
    ],
    isPopular: false,
    isProfitable: true,
    href: "tariffs",
    badgeKey: "spamLanding.pricingComboBadge",
  },
];

export default function PricingSection({
  t,
  isAuthenticated,
  registerHref,
}: PricingSectionProps) {
  return (
    <section
      id="pricing"
      className="pricing-section bg-white px-4 py-16 lg:px-8 lg:py-20"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "900px",
        paddingBottom: "2.5rem",
      }}
    >
      <div
        className="pricing-header mx-auto mb-16 max-w-[1200px] text-center"
      >
        <h2
          className="why-choose-title m-0 text-[clamp(1.8rem,3.2vw,2.5rem)] font-bold leading-[1.2] tracking-[-0.5px] text-brand-950"
        >
          {t("spamLanding.pricingTitle")}
        </h2>
      </div>

      <div className="pricing-grid mx-auto grid max-w-[1200px] gap-8 lg:grid-cols-3">
        {SPAM_PRICING_PLANS.map((plan, idx) => (
          <div
            key={idx}
            className={`pricing-card flex flex-col rounded-2xl border p-10 transition duration-200 ${
              plan.isPopular
                ? "border-transparent bg-brand-950 text-white shadow-sm"
                : plan.isProfitable
                  ? "border-brand-500 bg-brand-50 text-brand-950 shadow-sm"
                  : "border-[rgba(10,25,47,0.08)] bg-white text-brand-950 hover:border-[rgba(37,48,217,0.15)]"
            }`}
            style={plan.isProfitable ? { borderWidth: "2px" } : {}}
          >
            {plan.badgeKey && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm">
                {t(plan.badgeKey)}
              </span>
            )}
            <h3
              className={`m-0 mb-2 text-[1.3rem] font-bold ${
                plan.isPopular ? "text-white" : "text-brand-950"
              }`}
            >
              {t(plan.titleKey)}
            </h3>
            <p
              className={`pricing-card-desc mb-6 text-[0.95rem] leading-[1.5] ${
                plan.isPopular ? "text-white/80" : "text-neutral-600"
              }`}
            >
              {t(plan.descKey)}
            </p>
            <div className="pricing-price-wrap mb-8 flex items-baseline gap-1">
              <span
                className={`pricing-price text-[2rem] sm:text-[3rem] font-bold leading-none ${
                  plan.isPopular
                    ? "text-white"
                    : plan.isProfitable
                      ? "text-brand-500"
                      : "text-brand-950"
                }`}
              >
                {t(plan.priceKey)}
              </span>
              <span
                className={`pricing-period text-[0.95rem] font-semibold ${
                  plan.isPopular ? "text-white/70" : "text-neutral-600"
                }`}
              >
                {t(plan.periodKey)}
              </span>
            </div>
            <ul className="pricing-features mb-8 flex flex-1 list-none flex-col gap-3 p-0">
              {plan.featureKeys.map((featureKey) => (
                <li
                  key={featureKey}
                  className={`flex items-center gap-3 text-[0.95rem] font-medium ${
                    plan.isPopular ? "text-white/90" : "text-neutral-600"
                  }`}
                >
                  <i
                    className={
                      plan.isPopular ? "text-accent-500" : "text-brand-500"
                    }
                  >
                    <Check size={16} />
                  </i>
                  <span>{t(featureKey)}</span>
                </li>
              ))}
            </ul>
            <Link
              href={
                isAuthenticated
                  ? plan.href === "tariffs"
                    ? (checkIsSpamApp() ? "/tariffs" : "/spam/tariffs")
                    : (checkIsSpamApp() ? "/dashboard" : "/spam/dashboard")
                  : registerHref
              }
              className={`inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border-2 px-7 text-[0.98rem] font-bold tracking-[0.01em] transition duration-200 active:translate-y-0 active:shadow-none ${
                plan.isPopular
                  ? "border-brand-950 bg-brand-950 text-white shadow-sm hover:border-brand-600 hover:bg-brand-600"
                  : plan.isProfitable
                    ? "border-brand-500 bg-brand-600 text-white shadow-sm"
                    : "border-brand-950 bg-transparent text-brand-950 hover:bg-[rgba(10,25,47,0.06)]"
              }`}
            >
              {isAuthenticated
                ? plan.href === "tariffs"
                  ? t("spam.referralsAndTariffs")
                  : t("common.dashboard")
                : t("landing.pricingBtn")}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
