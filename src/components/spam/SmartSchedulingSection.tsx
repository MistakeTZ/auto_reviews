"use client";

import { Clock, Calendar, ShieldCheck } from "lucide-react";

type SmartSchedulingSectionProps = {
  t: (key: string) => string;
};

export default function SmartSchedulingSection({ t }: SmartSchedulingSectionProps) {
  return (
    <section
      id="scheduling"
      className="bg-white px-4 py-16 lg:px-8 lg:py-20 border-b border-neutral-100"
    >
      <div className="mx-auto mb-12 max-w-[1200px] text-center">
        <h2
          className="m-0 text-[clamp(1.8rem,3.2vw,2.5rem)] font-bold leading-[1.2] tracking-[-0.5px] text-brand-950"
        >
          {t("spamLanding.schedulingTitle")}
        </h2>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Descriptive details */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex gap-4 items-start">
            <div className="p-3 bg-brand-50 text-brand-600 rounded-2xl shrink-0 shadow-sm">
              <Calendar size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 mb-1">
                {t("spam.frequency") || "Frequency"}
              </h3>
              <p className="text-neutral-500 text-sm leading-relaxed">
                {t("spamLanding.schedulingDesc1")}
              </p>
            </div>
          </div>

          <div className="flex gap-4 items-start">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl shrink-0 shadow-sm">
              <Clock size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 mb-1">
                {t("spam.moscowHours")?.split(" (")[0] || "Moscow Time Matching"}
              </h3>
              <p className="text-neutral-500 text-sm leading-relaxed">
                {t("spamLanding.schedulingDesc2")}
              </p>
            </div>
          </div>

          <div className="flex gap-4 items-start">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl shrink-0 shadow-sm">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 mb-1">
                {t("spam.timeRange")?.split(".")[0] || "Anti-Bot Random Offset"}
              </h3>
              <p className="text-neutral-500 text-sm leading-relaxed">
                {t("spamLanding.schedulingDesc3")}
              </p>
            </div>
          </div>
        </div>

        {/* Visual timeline simulator */}
        <div className="lg:col-span-6">
          <div
            className="bg-white border border-neutral-100 rounded-3xl p-6 shadow-lg"
          >
            <h4 className="text-sm font-bold text-neutral-800 mb-6 flex items-center gap-2">
              <Clock size={16} className="text-brand-600" />
              {t("spamLanding.schedulingTimelineTitle")}
            </h4>

            <div className="relative border-l border-neutral-100 ml-3 pl-6 space-y-6">
              {/* Event 1 */}
              <div className="relative">
                <div className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-brand-600 bg-white shadow-sm" />
                <div className="bg-neutral-50/70 border border-neutral-100 rounded-2xl p-4 transition-all duration-300 hover:border-neutral-200">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-xs font-bold text-brand-600 bg-brand-50 border border-brand-100/50 px-2 py-0.5 rounded">
                      {t("spamLanding.schedulingTimelineItem1")}
                    </span>
                    <span className="text-xs text-neutral-400 font-mono">14:00 (MCK)</span>
                  </div>
                  <div className="text-neutral-500 text-xs flex justify-between items-center bg-white p-2.5 rounded-xl border border-dashed border-neutral-200">
                    <span className="flex items-center gap-1">
                      <Clock size={12} className="text-amber-500" />
                      {t("spamLanding.schedulingTimelineOffset")}
                    </span>
                    <strong className="text-neutral-700 font-mono">+12 min 37s</strong>
                  </div>
                  <div className="mt-3 text-xs font-bold text-neutral-800 flex justify-between">
                    <span>Sent at:</span>
                    <span className="text-emerald-600 font-mono">14:12:37</span>
                  </div>
                </div>
              </div>

              {/* Event 2 */}
              <div className="relative">
                <div className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-brand-600 bg-white shadow-sm" />
                <div className="bg-neutral-50/70 border border-neutral-100 rounded-2xl p-4 transition-all duration-300 hover:border-neutral-200">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-xs font-bold text-accent-600 bg-accent-50 border border-accent-100/50 px-2 py-0.5 rounded">
                      {t("spamLanding.schedulingTimelineItem2")}
                    </span>
                    <span className="text-xs text-neutral-400 font-mono">18:00 (MCK)</span>
                  </div>
                  <div className="text-neutral-500 text-xs flex justify-between items-center bg-white p-2.5 rounded-xl border border-dashed border-neutral-200">
                    <span className="flex items-center gap-1">
                      <Clock size={12} className="text-amber-500" />
                      {t("spamLanding.schedulingTimelineOffset")}
                    </span>
                    <strong className="text-neutral-700 font-mono">+4 min 19s</strong>
                  </div>
                  <div className="mt-3 text-xs font-bold text-neutral-800 flex justify-between">
                    <span>Sent at:</span>
                    <span className="text-emerald-600 font-mono">18:04:19</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
