"use client";


type HowItWorksSectionProps = {
  t: (key: string) => string;
};

export default function HowItWorksSection({ t }: HowItWorksSectionProps) {
  return (
    <section
      id="how-it-works"
      className="bg-white px-4 py-16 lg:px-8 lg:py-20 border-b border-neutral-100"
    >
      <div className="mx-auto mb-16 max-w-[1200px] text-center">
        <h2
          className="m-0 text-[clamp(1.8rem,3.2vw,2.5rem)] font-bold leading-[1.2] tracking-[-0.5px] text-brand-950"
        >
          {t("spamLanding.howTitle")}
        </h2>
      </div>

      <div className="max-w-[1100px] mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-8 relative">
        {/* Step 1 */}
        <div
          className="group relative flex flex-col items-center md:items-start text-center md:text-left bg-white border border-[rgba(71,85,105,0.1)] p-8 rounded-2xl shadow-sm hover:border-[rgba(99,102,241,0.2)] transition-all duration-300"
        >
          <div className="w-14 h-14 rounded-xl bg-brand-600 text-white font-bold flex items-center justify-center text-lg mb-6 shadow-sm transition-all duration-300">
            1
          </div>
          <h3 className="text-[1.05rem] font-bold text-neutral-900 mb-3">
            {t("spamLanding.howStep1Title")}
          </h3>
          <p className="text-neutral-600 text-sm leading-relaxed m-0 font-medium">
            {t("spamLanding.howStep1Desc")}
          </p>
        </div>

        {/* Step 2 */}
        <div
          className="group relative flex flex-col items-center md:items-start text-center md:text-left bg-white border border-[rgba(71,85,105,0.1)] p-8 rounded-2xl shadow-sm hover:border-[rgba(99,102,241,0.2)] transition-all duration-300"
        >
          <div className="w-14 h-14 rounded-xl bg-brand-600 text-white font-bold flex items-center justify-center text-lg mb-6 shadow-sm transition-all duration-300">
            2
          </div>
          <h3 className="text-[1.05rem] font-bold text-neutral-900 mb-3">
            {t("spamLanding.howStep2Title")}
          </h3>
          <p className="text-neutral-600 text-sm leading-relaxed m-0 font-medium">
            {t("spamLanding.howStep2Desc")}
          </p>
        </div>

        {/* Step 3 */}
        <div
          className="group relative flex flex-col items-center md:items-start text-center md:text-left bg-white border border-[rgba(71,85,105,0.1)] p-8 rounded-2xl shadow-sm hover:border-[rgba(99,102,241,0.2)] transition-all duration-300"
        >
          <div className="w-14 h-14 rounded-xl bg-brand-600 text-white font-bold flex items-center justify-center text-lg mb-6 shadow-sm transition-all duration-300">
            3
          </div>
          <h3 className="text-[1.05rem] font-bold text-neutral-900 mb-3">
            {t("spamLanding.howStep3Title")}
          </h3>
          <p className="text-neutral-600 text-sm leading-relaxed m-0 font-medium">
            {t("spamLanding.howStep3Desc")}
          </p>
        </div>
      </div>
    </section>
  );
}
