"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, HelpCircle } from "lucide-react";

type FAQSectionProps = {
  t: (key: string) => string;
};

export default function FAQSection({ t }: FAQSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqItems = [1, 2, 3, 4].map((num) => {
    return {
      q: t(`spamLanding.faq${num}Q`),
      a: t(`spamLanding.faq${num}A`),
    };
  });

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section
      id="faq"
      className="pricing-section bg-white px-4 py-16 lg:px-8 lg:py-20"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "900px",
        paddingBottom: "5rem",
        paddingTop: "3rem",
      }}
    >
      <div className="mx-auto mb-12 max-w-[1200px] text-center">
        <span
          className="mb-3 inline-block text-[0.78rem] font-bold text-brand-600"
        >
          FAQ
        </span>
        <h2
          className="m-0 text-[clamp(1.8rem,3.2vw,2.5rem)] font-bold leading-[1.2] tracking-[-0.5px] text-brand-950"
        >
          {t("landing.faqTitle") || "Frequently Asked Questions"}
        </h2>
      </div>

      <div className="max-w-[800px] mx-auto px-4 space-y-4">
        {faqItems.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <div
              key={index}
              className="border border-neutral-100 rounded-2xl overflow-hidden shadow-sm bg-neutral-50/30 hover:bg-neutral-50 transition-colors duration-200"
            >
              <button
                onClick={() => toggleFAQ(index)}
                className="w-full flex justify-between items-center text-left p-5 text-sm font-bold text-neutral-800 focus-visible:outline-none cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <HelpCircle size={18} className="text-brand-600 shrink-0" />
                  {item.q}
                </span>
                {isOpen ? (
                  <ChevronUp size={18} className="text-neutral-400 shrink-0" />
                ) : (
                  <ChevronDown size={18} className="text-neutral-400 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-0 text-neutral-500 text-sm font-semibold leading-relaxed border-t border-neutral-100 bg-white/50">
                  <p className="m-0 pt-4">{item.a}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
