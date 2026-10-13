"use client";

import { Send, Bell, ShieldAlert, Cpu } from "lucide-react";

type BotAlertsSectionProps = {
  t: (key: string) => string;
  language: string;
};

export default function BotAlertsSection({ t }: BotAlertsSectionProps) {
  return (
    <section
      id="bot-alerts"
      className="bg-white px-4 py-16 lg:px-8 lg:py-20 border-b border-neutral-100"
    >
      <div className="max-w-[1200px] mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Descriptive list */}
        <div className="lg:col-span-6 space-y-8">
          <div>
            <h2
              className="m-0 text-[clamp(1.8rem,3.2vw,2.5rem)] font-bold leading-[1.2] tracking-[-0.5px] text-brand-950"
            >
              {t("spamLanding.alertsTitle")}
            </h2>
          </div>

          <div className="space-y-6">
            <div className="flex gap-4 items-start">
              <div className="p-2.5 bg-brand-50 text-brand-600 rounded-xl shrink-0">
                <Bell size={18} />
              </div>
              <p className="text-neutral-500 text-sm leading-relaxed m-0">
                {t("spamLanding.alertsDesc1")}
              </p>
            </div>

            <div className="flex gap-4 items-start">
              <div className="p-2.5 bg-brand-50 text-brand-600 rounded-xl shrink-0">
                <ShieldAlert size={18} />
              </div>
              <p className="text-neutral-500 text-sm leading-relaxed m-0">
                {t("spamLanding.alertsDesc2")}
              </p>
            </div>

            <div className="flex gap-4 items-start">
              <div className="p-2.5 bg-brand-50 text-brand-600 rounded-xl shrink-0">
                <Cpu size={18} />
              </div>
              <p className="text-neutral-500 text-sm leading-relaxed m-0">
                {t("spamLanding.alertsDesc3")}
              </p>
            </div>
          </div>
        </div>

        {/* Telegram Chat mockup */}
        <div className="lg:col-span-6 w-full flex justify-center">
          <div
            className="w-full max-w-[420px] bg-neutral-50 border border-neutral-200 rounded-3xl p-5 shadow-lg relative"
          >
            {/* Header phone status bar */}
            <div className="flex justify-between items-center text-xs text-neutral-400 font-bold mb-4 font-mono">
              <span>LTE 12:45 PM</span>
              <span className="text-[#229ED9] font-semibold flex items-center gap-1">
                <Send size={10} className="fill-[#229ED9]" /> Telegram
              </span>
            </div>

            {/* Telegram App chat window wrapper */}
            <div className="bg-neutral-200 border border-neutral-200 rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-neutral-200/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#229ED9] text-white flex items-center justify-center font-bold text-xs">
                    RS
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-neutral-800 leading-none">reSpam Bot</h5>
                    <span className="text-xs text-neutral-400 leading-none">official bot assistant</span>
                  </div>
                </div>
                <span className="text-xs text-neutral-400 font-bold font-mono">12:44</span>
              </div>

              {/* Message block */}
              <div className="bg-white border border-neutral-200/50 rounded-2xl p-3.5 text-xs text-neutral-700 font-mono shadow-sm">
                <p className="m-0 leading-relaxed text-xs">
                  {t("spamLanding.alertsVisualAlert")}
                </p>
              </div>

              {/* Bot action buttons mock */}
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <div className="bg-white border border-neutral-200 text-center py-2.5 rounded-xl text-[#229ED9] hover:bg-neutral-50 cursor-pointer transition-colors shadow-sm">
                  Resume campaign
                </div>
                <div className="bg-white border border-neutral-200 text-center py-2.5 rounded-xl text-neutral-500 hover:bg-neutral-50 cursor-pointer transition-colors shadow-sm">
                  Open WB Chat
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
