"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Bot, ExternalLink, Mail, Plus, RefreshCw, Send, Trash2 } from "lucide-react";

import { useTranslation } from "@/hooks/useTranslation";
import { useAppStore } from "@/store/useAppStore";
import { toast, confirmDialog } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Input";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";
const DEFAULT_BOTS_CONFIG = {
  tg_bot: process.env.TG_BOT_NAME || "none",
  max_bot: process.env.MAX_BOT_NAME || "none",
};

type NotificationMethodType = "telegram" | "email" | "max";

export default function NotificationMethodsSection() {
  const notificationMethods = useAppStore((state) => state.notificationMethods);
  const fetchNotificationMethods = useAppStore(
    (state) => state.fetchNotificationMethods,
  );
  const addNotificationMethod = useAppStore(
    (state) => state.addNotificationMethod,
  );
  const deleteNotificationMethod = useAppStore(
    (state) => state.deleteNotificationMethod,
  );
  const userUuid = useAppStore((state) => state.userUuid);
  const fetchMe = useAppStore((state) => state.fetchMe);

  const { t } = useTranslation();

  const [newMethodType, setNewMethodType] =
    useState<NotificationMethodType>("telegram");
  const [newMethodValue, setNewMethodValue] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [botsConfig, setBotsConfig] = useState(DEFAULT_BOTS_CONFIG);

  useEffect(() => {
    fetchNotificationMethods();
    fetchMe();

    fetch(`${API_URL}/settings/bots-config`)
      .then((res) => res.json())
      .then((data) => {
        if (data && (data.tg_bot || data.max_bot)) {
          setBotsConfig((prev) => ({ ...prev, ...data }));
        }
      })
      .catch((err) => console.error("Error loading bots config:", err));
  }, [fetchNotificationMethods, fetchMe]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchNotificationMethods();
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchNotificationMethods]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await fetchNotificationMethods();
    setIsRefreshing(false);
  };

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMethodType !== "email" || !newMethodValue) return;

    if (notificationMethods.length >= 5) {
      toast.error(t("settings.methodsLimitAlert"));
      return;
    }

    await addNotificationMethod({
      type: "email",
      value: newMethodValue,
      isActive: true,
    });

    setNewMethodValue("");
  };

  const reachedLimit = notificationMethods.length >= 5;

  const handleDelete = async (id: number) => {
    if (await confirmDialog({ title: t("common.deleteConfirmTitle"), danger: true })) {
      deleteNotificationMethod(id);
    }
  };

  const methodMeta = (type: string) =>
    type === "email"
      ? { icon: <Mail size={18} />, label: t("settings.methodEmailAddress") }
      : type === "telegram"
        ? { icon: <Send size={18} />, label: t("settings.methodTelegramBot") }
        : { icon: <Bot size={18} />, label: t("settings.methodMaxBot") };

  const botName = newMethodType === "telegram" ? "Telegram" : "Max";

  return (
    <Card>
      <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">{t("settings.notifMethods")}</h2>
          <p className="mt-0.5 text-sm text-neutral-500">
            {t("settings.notifMethodsDescMock")} · {t("settings.maxMethodsLimit")}
          </p>
        </div>
        <Button
          icon
          size="sm"
          variant="ghost"
          aria-label={t("settings.refreshBotList")}
          title={t("settings.refreshBotList")}
          onClick={handleManualRefresh}
        >
          <RefreshCw size={16} className={isRefreshing ? "animate-spin" : ""} />
        </Button>
      </div>

      <div className="p-5">
        {notificationMethods && notificationMethods.length > 0 ? (
          <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
            {notificationMethods.map((method) => {
              const meta = methodMeta(method.type);
              return (
                <li key={method.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="text-neutral-500">{meta.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-neutral-900">{meta.label}</span>
                      <Badge tone="success">{t("settings.connected")}</Badge>
                    </div>
                    <p className="truncate font-mono text-xs text-neutral-500">
                      {method.type === "email" ? method.value : `${t("settings.chatIdPrefix")} ${method.value}`}
                    </p>
                  </div>
                  <Button
                    icon
                    size="sm"
                    variant="ghost"
                    aria-label={t("common.delete")}
                    onClick={() => handleDelete(method.id)}
                    className="hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">
            {t("settings.noMethodsAdded")}
          </p>
        )}

        <div className="mt-5 space-y-4 border-t border-neutral-200 pt-5">
          <h3 className="text-sm font-medium text-neutral-900">{t("settings.connectNewChannel")}</h3>

          {reachedLimit ? (
            <p className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              <AlertCircle size={16} className="shrink-0" />
              {t("settings.methodsLimitReached")}
            </p>
          ) : (
            <>
              <Field label={t("settings.methodType")} htmlFor="method-type" className="max-w-xs">
                <Select
                  id="method-type"
                  value={newMethodType}
                  onChange={(e) => setNewMethodType(e.target.value as NotificationMethodType)}
                >
                  <option value="email">{t("settings.typeEmail")}</option>
                  <option value="telegram">{t("settings.typeTelegram")}</option>
                  <option value="max">{t("settings.typeMax")}</option>
                </Select>
              </Field>

              {newMethodType === "email" ? (
                <form onSubmit={handleAddEmail} className="flex max-w-lg items-end gap-2">
                  <Field label={t("settings.methodValue")} htmlFor="method-email" className="flex-1">
                    <Input
                      id="method-email"
                      type="email"
                      required
                      placeholder={t("settings.methodValuePlaceholder")}
                      value={newMethodValue}
                      onChange={(e) => setNewMethodValue(e.target.value)}
                    />
                  </Field>
                  <Button type="submit">
                    <Plus size={16} />
                    {t("settings.addMethod")}
                  </Button>
                </form>
              ) : (
                <div className="max-w-lg space-y-3 rounded-lg bg-neutral-50 p-4">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">
                      {t("settings.connectBotTitle").replace("{{bot}}", botName)}
                    </p>
                    <p className="mt-0.5 text-sm text-neutral-600">{t("settings.connectBotDescription")}</p>
                  </div>
                  {userUuid ? (
                    <a
                      href={
                        newMethodType === "telegram"
                          ? `https://t.me/${botsConfig.tg_bot}?start=${userUuid}`
                          : `https://max.ru/${botsConfig.max_bot}?start=${userUuid}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className={buttonClasses()}
                    >
                      <ExternalLink size={14} />
                      {t(newMethodType === "telegram" ? "settings.openInTelegram" : "settings.openInMax")}
                    </a>
                  ) : (
                    <p className="text-sm text-neutral-500">{t("settings.generatingLink")}</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
