"use client";

import Link from "next/link";
import { useAppStore } from "@/store/useAppStore";
import { checkIsSpamApp } from "@/lib/isSpamApp";
import {
  LayoutDashboard,
  MessageSquare,
  CircleHelp,
  ShieldAlert,
  Settings,
  LogOut,
  Menu,
  X,
  Gift,
  Megaphone,
  CreditCard,
  FlaskConical,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "@/hooks/useTranslation";
import { useEffect, useState } from "react";

export default function Sidebar() {
  const {
    isAuthenticated,
    jwtToken,
    logout,
    fetchMe,
    fetchProducts,
    fetchRules,
    fetchReviews,
    userName,
    apiToken,
    tariffType,
    hasActiveSubscription,
    respamTariffType,
    hasActiveSpamSubscription,
    hasWbChatApiToken,
  } = useAppStore();
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();

  const [isSpamMode, setIsSpamMode] = useState(false);

  const getSwitcherHref = (currentActiveSpam: boolean) => {
    const isSpamApp = checkIsSpamApp();
    if (isSpamApp) {
      return "https://reanswer.ru/dashboard";
    } else {
      return currentActiveSpam ? "/dashboard" : "https://spam.reanswer.ru/dashboard";
    }
  };

  useEffect(() => {
    const isSpamRoute = pathname.startsWith("/spam") || checkIsSpamApp();
    const isFromSpamParam =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("from") === "spam";
    setIsSpamMode(isSpamRoute || isFromSpamParam);
  }, [pathname]);

  const getPlanBadge = () => {
    const activeSub = isSpamMode
      ? hasActiveSpamSubscription
      : hasActiveSubscription;
    const tariff = isSpamMode ? respamTariffType : tariffType;
    const hasToken = isSpamMode ? hasWbChatApiToken : !!apiToken;

    const planName = !activeSub
      ? !hasToken
        ? "subscription.noToken"
        : "subscription.expiredPlan"
      : tariff === "trial"
        ? "subscription.trialPlan"
        : "subscription.premiumPlanShort";

    const badgeClass = !activeSub
      ? "text-xs font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md border border-rose-200"
      : tariff === "trial"
        ? "text-xs font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-md border border-amber-200"
        : "text-xs font-bold bg-brand-100 text-brand-700 px-2 py-0.5 rounded-md border border-brand-200";

    return <span className={badgeClass}>{t(planName)}</span>;
  };

  useEffect(() => {
    if (isAuthenticated && jwtToken) {
      fetchMe();
      fetchProducts();
      fetchRules();
      fetchReviews();
    }
  }, [
    isAuthenticated,
    jwtToken,
    fetchMe,
    fetchProducts,
    fetchRules,
    fetchReviews,
  ]);

  const [isOpen, setIsOpen] = useState(false);
  const [showMobileSwitcher, setShowMobileSwitcher] = useState(false);

  if (
    pathname === "/" ||
    pathname === "/spam" ||
    (!isAuthenticated && pathname !== "/demo")
  )
    return null;

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  const mode = isSpamMode ? "respam" : "reanswer";

  const linkClass = (path: string, activeSpam: boolean) => {
    const isActive = pathname === path || pathname.startsWith(`${path}/`);
    return `flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all duration-200 font-medium ${
      isActive
        ? activeSpam
          ? "bg-accent-50 text-accent-700 font-semibold"
          : "bg-brand-50 text-brand-700 font-semibold"
        : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
    }`;
  };

  const renderSidebarContent = (
    sidebarMode: "reanswer" | "respam",
    onClose?: () => void,
  ) => {
    const activeSpam = sidebarMode === "respam";
    const isSpamApp = checkIsSpamApp();
    const prefix = isSpamApp ? "" : "/spam";
    const tabs = activeSpam
      ? [
          {
            href: `${prefix}/dashboard`,
            label: t("spam.dashboardTab"),
            icon: LayoutDashboard,
          },
          {
            href: `${prefix}/rules`,
            label: t("spam.rulesTab"),
            icon: Megaphone,
          },
          {
            href: `${prefix}/ab-tests`,
            label: t("spam.abTestsTab"),
            icon: FlaskConical,
          },
          {
            href: `${prefix}/settings`,
            label: t("spam.settingsTab"),
            icon: Settings,
          },
          {
            href: `${prefix}/tariffs`,
            label: t("spam.referralsTab"),
            icon: CreditCard,
          },
        ]
      : [
          {
            href: "/dashboard",
            label: t("common.dashboard"),
            icon: LayoutDashboard,
          },
          {
            href: "/reviews",
            label: t("common.reviewsInbox"),
            icon: MessageSquare,
          },
          {
            href: "/questions",
            label: t("common.questionsInbox"),
            icon: CircleHelp,
          },
          {
            href: "/rules",
            label: t("common.autoAnswerRules"),
            icon: ShieldAlert,
          },
          {
            href: "/settings",
            label: t("common.settings"),
            icon: Settings,
          },
          {
            href: "/referrals",
            label: t("referrals.title"),
            icon: Gift,
          },
        ];

    return (
      <div className="h-full flex flex-col justify-between">
        <div className="flex flex-col flex-1 min-h-0">
          {/* Logo / Header */}
          <div className="relative group p-6 border-b border-neutral-100/50 shrink-0">
            <div className="flex justify-between items-center">
              <a
                className="text-left cursor-pointer select-none"
                href={activeSpam ? "https://spam.reanswer.ru" : "https://reanswer.ru"}
                // onClick={() => setShowMobileSwitcher(!showMobileSwitcher)}
              >
                <span
                  className={`block text-2xl font-bold tracking-tight transition-colors ${
                    activeSpam
                      ? " text-accent-600"
                      : "text-brand-600"
                  }`}
                >
                  {activeSpam ? "reSpam" : "reAnswer"}
                </span>
                <p className="text-xs font-semibold text-neutral-400 mt-1">
                  Wildberries
                </p>
              </a>
              {/* {onClose && (
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg bg-neutral-50 hover:bg-neutral-100 hover:text-rose-600 text-neutral-500 transition-colors"
                  title="Close Menu"
                >
                  <X size={18} />
                </button>
              )} */}
            </div>

            {/* Hover/Click Switch Option (Premium Popover Modal) */}
            {/* <div
              className={`absolute left-3 right-6 top-[72px] z-50 bg-white border border-neutral-200/80 rounded-2xl shadow-lg p-4 transition-all duration-200 origin-top ${
                showMobileSwitcher
                  ? "block scale-100 opacity-100 translate-y-0"
                  : "hidden group-hover:block group-hover:opacity-100 animate-in fade-in slide-in-from-top-2"
              }`}
              style={{ minWidth: "230px" }}
            >
              <div className="absolute -top-2 left-12 w-4 h-4 bg-white border-t border-l border-neutral-200/80 rotate-45" />

              <p className="text-xs font-bold text-neutral-400 mb-2 px-2 relative z-10">
                {t("common.switchService")}
              </p>
              <Link
                href={getSwitcherHref(activeSpam)}
                onClick={() => {
                  setShowMobileSwitcher(false);
                  if (onClose) onClose();
                }}
                className={`flex items-center space-x-3 px-3 py-3 rounded-xl transition-all duration-200 font-semibold text-sm border border-transparent hover:border-neutral-100 shadow-sm relative z-10 ${
                  activeSpam
                    ? "text-brand-600 bg-brand-50/50 hover:bg-brand-50"
                    : "text-accent-600 bg-accent-50/50 hover:bg-accent-50"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                    activeSpam
                      ? "bg-brand-500 text-white"
                      : "bg-accent-500 text-white"
                  }`}
                >
                  {activeSpam ? (
                    <MessageSquare size={18} />
                  ) : (
                    <Megaphone size={18} />
                  )}
                </div>
                <div className="text-left overflow-hidden">
                  <p className="font-bold text-neutral-800 leading-none">
                    {activeSpam ? "reAnswer" : "reSpam"}
                  </p>
                  <p className="text-xs text-neutral-500 truncate mt-1">
                    {activeSpam
                      ? t("common.reviewsAndAI")
                      : t("common.chatCampaigns")}
                  </p>
                </div>
              </Link>
            </div> */}
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto px-4 space-y-1.5 mt-6">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  onClick={onClose}
                  className={linkClass(tab.href, activeSpam)}
                >
                  <Icon size={18} />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Info / Profile Section */}
        <div className="p-4 m-4 bg-neutral-50 rounded-2xl border border-neutral-100 shrink-0">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center text-white font-bold shadow-sm shrink-0">
              {(userName || t("common.sellerAccount"))[0].toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-neutral-800 truncate">
                {userName || t("common.sellerAccount")}
              </p>
              <div className="mt-1">{getPlanBadge()}</div>
            </div>
          </div>
          <button
            onClick={() => {
              if (onClose) onClose();
              handleLogout();
            }}
            className="flex items-center justify-center space-x-2 text-sm font-semibold text-rose-600 hover:text-rose-700 transition-colors w-full px-3 py-2 rounded-xl bg-neutral-50 hover:bg-neutral-100"
          >
            <LogOut size={16} />
            <span>{t("common.logout")}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Mobile Sticky Top Header */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-white border-b border-neutral-200/80 z-30 flex items-center justify-between px-6 md:hidden shadow-sm">
        <button
          onClick={() => setIsOpen(true)}
          className={`p-2.5 rounded-xl bg-neutral-50 hover:bg-neutral-100 transition-all duration-200 ${
            isSpamMode
              ? "text-neutral-600 hover:text-accent-600"
              : "text-neutral-600 hover:text-brand-600"
          }`}
          aria-label="Menu"
          aria-expanded={isOpen}
        >
          <Menu size={22} />
        </button>
        <Link href="/" className="text-center">
          <span
            className={`text-xl font-bold tracking-tight leading-none ${
              isSpamMode ? "text-accent-600" : "text-brand-600"
            }`}
          >
            {isSpamMode ? "reSpam" : "reAnswer"}
          </span>
          <p className="text-xs font-bold text-neutral-400 mt-0.5">
            Wildberries
          </p>
        </Link>

        <Link
          href={getSwitcherHref(isSpamMode)}
          className={`p-2.5 rounded-xl border transition-all duration-200 flex items-center justify-center shrink-0 ${
            isSpamMode
              ? "bg-brand-50/50 border-brand-200/50 text-brand-600 hover:bg-brand-50"
              : "bg-accent-50/50 border-accent-200/50 text-accent-600 hover:bg-accent-50"
          }`}
          title={isSpamMode ? "reAnswer" : "reSpam"}
        >
          {isSpamMode ? <MessageSquare size={18} /> : <Megaphone size={18} />}
        </Link>
      </header>

      {/* Mobile Drawer Overlay / Backdrop */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-neutral-900/40 z-40 md:hidden animate-fade-in"
        />
      )}

      {/* Mobile Sidebar Drawer */}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-64 bg-white z-50 flex flex-col shadow-lg md:hidden transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-full overflow-hidden">
          {renderSidebarContent(mode, () => {
            setIsOpen(false);
            setShowMobileSwitcher(false);
          })}
        </div>
      </aside>

      {/* Desktop Sidebar */}
      <aside className="w-64 hidden md:block border-r border-neutral-200 bg-white shadow-sm shrink-0">
        <div className="sticky top-0 h-screen overflow-hidden z-10">
          {renderSidebarContent(mode)}
        </div>
      </aside>

      {/* Desktop Switcher Button in Top-Right Corner */}
      <div className="fixed top-6 right-6 z-40 hidden md:block">
        <Link
          href={getSwitcherHref(isSpamMode)}
          className={`p-2.5 rounded-xl border transition-all duration-200 flex items-center justify-center shrink-0 shadow-sm ${
            isSpamMode
              ? "bg-brand-50/80 border-brand-200/80 text-brand-600 hover:bg-brand-50"
              : "bg-accent-50/80 border-accent-200/80 text-accent-600 hover:bg-accent-50"
          }`}
          title={isSpamMode ? "reAnswer" : "reSpam"}
        >
          {isSpamMode ? <MessageSquare size={18} /> : <Megaphone size={18} />}
        </Link>
      </div>
    </>
  );
}
