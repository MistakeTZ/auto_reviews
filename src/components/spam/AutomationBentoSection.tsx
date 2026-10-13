"use client";

import React from "react";
import {
  Bell,
  Calendar,
  Clock,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Zap,
} from "lucide-react";

type AutomationBentoSectionProps = {
  t: (key: string) => string;
};

export default function AutomationBentoSection({
  t,
}: AutomationBentoSectionProps) {
  return (
    <section
      id="automation-stack"
      className="bg-white px-4 py-16 lg:px-8 lg:py-24 border-b border-neutral-100/80 select-none"
    >
      {/* Section Header */}
      <div className="mx-auto mb-16 max-w-[1200px] text-center">
        <span
          className="mb-3 inline-block text-[0.75rem] font-bold text-brand-600/90 bg-brand-50/60 px-3 py-1 rounded-full"
        >
          {t("spamLanding.schedulingTag")}
        </span>
        <h2
          className="m-0 mt-2 text-[clamp(2rem,3.5vw,2.75rem)] font-bold tracking-tight text-neutral-900"
        >
          {t("spamLanding.schedulingTitle")}
        </h2>
      </div>

      {/* Bento Grid Layout */}
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-max lg:auto-rows-[230px]">
        {/* BLOCK 1: Smart Scheduling (2x2 Main Driver) */}
        <div
          className="group md:col-span-2 lg:row-span-2 bg-white border border-neutral-200/60 rounded-2xl p-6 lg:p-8 shadow-sm hover:border-brand-100 transition-all duration-500 relative flex flex-col justify-between overflow-hidden"
        >
          <div className="max-w-md z-10">
            <span className="p-2.5 bg-brand-50 text-brand-600 rounded-2xl inline-flex mb-5 shadow-sm ring-4 ring-brand-50/50">
              <Calendar size={20} />
            </span>
            <h3 className="text-xl font-bold text-neutral-900 tracking-tight">
              {t("spamLanding.schedulingTitle")}
            </h3>
            <p className="text-neutral-500 mt-2.5 text-sm leading-relaxed font-medium">
              {t("spamLanding.schedulingDesc1")}{" "}
              {t("spamLanding.schedulingDesc2")}
            </p>

            <div className="flex flex-wrap gap-2 mt-5">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-50 border border-neutral-100 text-xs font-semibold text-neutral-600 shadow-sm"
                style={{ maxWidth: "300px" }}
              >
                <Clock size={13} className="text-emerald-500" />
                {t("spam.moscowHours")?.split(" (")[0] || "Moscow Time"}
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-50 border border-neutral-100 text-xs font-semibold text-neutral-600 shadow-sm"
                style={{ maxWidth: "300px" }}
              >
                <ShieldCheck
                  size={13}
                  className="text-brand-500"
                  style={{ minWidth: "16px" }}
                />
                {t("spam.timeRange")?.split(".")[0] || "Random Offset"}
              </span>
            </div>
          </div>

          {/* Visual UI Asset */}
          <div className="hidden lg:flex flex-col gap-3 absolute right-6 bottom-6 w-[42%] bg-neutral-50/80 border border-neutral-200/50 rounded-2xl p-4 text-xs shadow-inner transition-all duration-500 group-hover:bg-white group-hover:border-brand-100">
            <h4 className="m-0 flex items-center gap-2 text-xs font-boldst text-neutral-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {t("spamLanding.schedulingTimelineTitle") || "Queue Stream"}
            </h4>
            <div className="space-y-2">
              <div className="rounded-xl border border-neutral-100 bg-white p-3 shadow-sm transition-all duration-500 group-hover:border-brand-100">
                <div className="mb-1 flex items-center justify-between font-bold text-xs">
                  <span className="text-brand-600">
                    {t("spamLanding.schedulingTimelineItem1")}
                  </span>
                  <span className="font-mono text-neutral-400">14:00</span>
                </div>
                <p className="m-0 text-xs font-semibold text-emerald-600/90">
                  {t("spamLanding.schedulingTimelineOffset")}: +12m 37s
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-white p-3 shadow-sm transition-all duration-500 group-hover:border-accent-100 delay-75">
                <div className="mb-1 flex items-center justify-between font-bold text-xs">
                  <span className="text-accent-600">
                    {t("spamLanding.schedulingTimelineItem2")}
                  </span>
                  <span className="font-mono text-neutral-400">18:00</span>
                </div>
                <p className="m-0 text-xs font-semibold text-emerald-600/90">
                  {t("spamLanding.schedulingTimelineOffset")}: +4m 19s
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* BLOCK 2: Smart Pause System (1x2 Tall Sidebar) */}
        <div
          className="group md:col-span-1 lg:row-span-2 bg-white border border-neutral-200/60 rounded-2xl p-6 lg:p-8 shadow-sm hover:border-rose-100 transition-all duration-500 relative flex flex-col justify-between overflow-hidden"
        >
          <div className="z-10">
            <span className="p-2.5 bg-rose-50 text-rose-600 rounded-2xl inline-flex mb-5 shadow-sm ring-4 ring-rose-50/50">
              <ShieldAlert size={20} />
            </span>
            <h3 className="text-xl font-bold text-neutral-900 tracking-tight">
              {t("spamLanding.pauseTitle")}
            </h3>
            <p className="text-neutral-500 mt-2.5 text-sm leading-relaxed font-medium">
              {t("spamLanding.pauseDesc2")}
            </p>
          </div>

          {/* Visual UI Grid */}
          <div className="hidden lg:grid grid-cols-2 gap-2 text-center text-xs font-bold mt-6">
            <div className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-3 flex flex-col items-center justify-center transition-all duration-500 group-hover:bg-white">
              <MessageSquare className="text-neutral-400 mb-1.5" size={14} />
              <span className="text-neutral-600 text-xs truncate w-full font-semibold">
                {t("spamLanding.pauseVisualStep1")}
              </span>
            </div>
            <div className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-3 flex flex-col items-center justify-center transition-all duration-500 group-hover:bg-white">
              <RefreshCw className="text-neutral-400 mb-1.5" size={14} />
              <span className="text-neutral-600 text-xs truncate w-full font-semibold">
                {t("spamLanding.pauseVisualStep2")}
              </span>
            </div>
            <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-3 flex flex-col items-center justify-center text-rose-700 transition-all duration-500 group-hover:bg-rose-50/80">
              <ShieldAlert
                className="mb-1.5 text-rose-500"
                size={14}
              />
              <span className="text-xs truncate w-full font-bold">
                {t("spamLanding.pauseVisualStep3")}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 flex flex-col items-center justify-center text-emerald-700 transition-all duration-500 group-hover:bg-emerald-50/80">
              <UserCheck className="mb-1.5 text-emerald-500" size={14} />
              <span className="text-xs truncate w-full font-bold">
                {t("spamLanding.pauseVisualStep4")}
              </span>
            </div>
          </div>
        </div>

        {/* BLOCK 3: Telegram Alerts (2x1 Contrast Anchor - Re-ordered logically for grid mapping) */}
        <div
          className="group md:col-span-2 lg:col-span-2 bg-white border border-neutral-200/60 rounded-2xl p-6 lg:p-8 shadow-md hover:border-brand-500/30 transition-all duration-500 relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 overflow-hidden"
        >
          <div className="max-w-md z-10">
            <h3 className="text-lg font-bold flex items-center gap-2.5">
              <span className="text-brand-400 p-1.5 bg-brand-500/10 rounded-xl">
                <Bell size={18} />
              </span>
              {t("spamLanding.alertsTitle")}
            </h3>
            <p className="text-neutral-400 mt-2.5 text-xs leading-relaxed font-medium">
              {t("spamLanding.alertsDesc2")}
            </p>
          </div>

          {/* Premium Telegram Notification Asset */}
          <div className="hidden lg:flex bg-neutral-900/90 text-white text-xs rounded-2xl p-3.5 shadow-lg items-center gap-3 shrink-0 w-[290px] border border-neutral-800/80 transition-all duration-500 transform group-hover:border-neutral-700">
            <div className="w-8 h-8 bg-[#229ED9] rounded-full flex items-center justify-center shrink-0 shadow-md">
              <Send
                size={13}
                className="fill-white text-white -translate-x-[1px] translate-y-[0.5px]"
              />
            </div>
            <div className="truncate flex-1">
              <div className="flex justify-between items-center mb-0.5">
                <span className="font-bold text-brand-400 text-xs tracking-wide">
                  Telegram Bot
                </span>
                <span className="text-xs text-neutral-500 font-bold">
                  Just Now
                </span>
              </div>
              <span className="text-neutral-300 block text-xs truncate font-medium">
                {t("spamLanding.alertsVisualAlert") ||
                  "Notification preview..."}
              </span>
            </div>
          </div>
        </div>

        {/* BLOCK 4: Protection Engine (1x1 Accent Card) */}
        <div
          className="group md:col-span-1 lg:col-span-1 bg-white border border-neutral-200/60 rounded-2xl p-6 shadow-sm hover:border-amber-200 transition-all duration-500 flex flex-col justify-between relative overflow-hidden"
        >
          <div>
            <h3 className="text-lg font-bold text-neutral-900 flex items-center gap-2.5">
              <span className="text-amber-500 p-1.5 bg-amber-50 rounded-xl">
                <Zap size={16} className="fill-amber-500" />
              </span>
              {t("spamLanding.protectionTitle") || "Anti-Fingerprint"}
            </h3>
            <p className="text-neutral-500 mt-2.5 text-xs leading-relaxed font-medium">
              {t("spamLanding.protectionDesc") ||
                "Dynamic system simulation ensuring native interactions."}
            </p>
          </div>

          {/* Hardened hardware metrics instead of loose text dividers */}
          <div className="hidden lg:flex flex-col gap-1.5 mt-4">
            <div className="flex justify-between items-center text-xs font-bold bg-white/80 border border-neutral-100 rounded-xl px-2.5 py-1.5 shadow-sm transition-transform duration-500">
              <span className="text-neutral-400">CORE API</span>
              <span className="text-emerald-600">ОФИЦИАЛЬНЫЙ</span>
            </div>
            <div className="flex justify-between items-center text-xs font-bold bg-white/80 border border-neutral-100 rounded-xl px-2.5 py-1.5 shadow-sm transition-transform duration-500 delay-75">
              <span className="text-neutral-400">RATE LIMITS</span>
              <span className="text-amber-600">СТРОГО В РАМКАХ</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
