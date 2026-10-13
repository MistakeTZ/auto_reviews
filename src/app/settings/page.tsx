"use client";

import { useAppStore } from "@/store/useAppStore";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, ExternalLink, Check, Copy } from "lucide-react";
import { useState, useEffect } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import FlagSwitcher from "@/components/ui/FlagSwitcher";
import { trackMetrikaGoal } from "@/lib/metrika";
import NotificationMethodsSection from "@/components/settings/NotificationMethodsSection";
import HelpSection from "@/components/settings/HelpSection";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Feedback";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";
type QuestionAnswerMode = "none" | "manual" | "confirm" | "auto";

export default function SettingsPage() {
  const apiToken = useAppStore((state) => state.apiToken);
  const cabinet = useAppStore((state) => state.cabinet);
  const setToken = useAppStore((state) => state.setToken);
  const fetchMe = useAppStore((state) => state.fetchMe);
  const jwtToken = useAppStore((state) => state.jwtToken);

  const { t, language, setLanguage } = useTranslation();
  const [tokenInput, setTokenInput] = useState(apiToken || "");
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [copied, setCopied] = useState(false);
  const [questionAnswerMode, setQuestionAnswerMode] =
    useState<QuestionAnswerMode>("manual");
  const [questionAnswerPrompt, setQuestionAnswerPrompt] = useState("");
  const [isLoadingQuestionSettings, setIsLoadingQuestionSettings] =
    useState(false);
  const [isSavingQuestionSettings, setIsSavingQuestionSettings] =
    useState(false);
  const [questionSettingsError, setQuestionSettingsError] = useState<
    string | null
  >(null);

  // Initial load
  useEffect(() => {
    fetchMe();

    if (jwtToken) {
      setIsLoadingQuestionSettings(true);
      fetch(`${API_URL}/settings/question-answer-settings`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      })
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data) => {
          const mode = String(
            data?.question_answer_mode || "manual",
          ).toLowerCase();
          if (
            mode === "none" ||
            mode === "manual" ||
            mode === "confirm" ||
            mode === "auto"
          ) {
            setQuestionAnswerMode(mode);
          } else {
            setQuestionAnswerMode("manual");
          }
          setQuestionAnswerPrompt(data?.question_answer_prompt || "");
          setQuestionSettingsError(null);
        })
        .catch(() => {
          setQuestionSettingsError(
            t("settings.questionAnswerSettingsErrorFallback"),
          );
        })
        .finally(() => {
          setIsLoadingQuestionSettings(false);
        });
    }
  }, [fetchMe, jwtToken, t]);

  const handleTokenChange = (val: string) => {
    setTokenInput(val);
    if (errorMsg) setErrorMsg(null);
  };

  const handleSave = async () => {
    setIsVerifying(true);
    setErrorMsg(null);
    try {
      const isFirstTokenConnect = !apiToken;
      await setToken(tokenInput);
      if (isFirstTokenConnect) {
        trackMetrikaGoal("inputToken", "inputToken");
      }
      toast.success(t("common.saved"));
    } catch (e) {
      setErrorMsg((e instanceof Error && e.message) || t("settings.tokenSaveErrorFallback"));
    } finally {
      setIsVerifying(false);
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "ru" : "en");
  };

  const handleSaveQuestionSettings = async () => {
    if (!jwtToken) return;
    setIsSavingQuestionSettings(true);
    setQuestionSettingsError(null);

    try {
      const res = await fetch(`${API_URL}/settings/question-answer-settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtToken}`,
        },
        body: JSON.stringify({
          question_answer_mode: questionAnswerMode,
          question_answer_prompt: questionAnswerPrompt,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          data.detail ||
            data.message ||
            t("settings.questionAnswerSettingsErrorFallback"),
        );
      }

      toast.success(t("settings.settingsSavedSuccess"));
    } catch (e) {
      setQuestionSettingsError(
        (e instanceof Error && e.message) || t("settings.questionAnswerSettingsErrorFallback"),
      );
    } finally {
      setIsSavingQuestionSettings(false);
    }
  };

  const copyToClipboard = () => {
    const valueToCopy = tokenInput || apiToken || "";
    if (valueToCopy) {
      navigator.clipboard.writeText(valueToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const apiTitle =
    language === "ru"
      ? cabinet === "ozon"
        ? "Интеграция по API Ozon"
        : "Интеграция по API Wildberries / Ozon"
      : cabinet === "ozon"
        ? "Ozon API Integration"
        : "Wildberries / Ozon API Integration";

  const tokenValue = tokenInput || apiToken || "";
  const questionsBusy = isLoadingQuestionSettings || isSavingQuestionSettings;

  return (
    <div className="pt-24 px-4 pb-12 md:p-8 w-full max-w-3xl mx-auto space-y-6">
      <PageHeader title={t("settings.title")} description={t("settings.subtitle")} />

      {/* API token */}
      <Card>
        <div className="flex flex-col gap-3 border-b border-neutral-200 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">{apiTitle}</h2>
            <p className="mt-0.5 text-sm text-neutral-500">{t("settings.wbApiTokenCardDesc")}</p>
          </div>
          {apiToken ? (
            <Badge tone="success" className="shrink-0">
              <CheckCircle2 size={12} />
              {t("settings.apiConnectedSuccess")} {cabinet === "ozon" ? "(Ozon)" : "(Wildberries)"}
            </Badge>
          ) : (
            <Badge tone="danger" className="shrink-0">
              <AlertCircle size={12} />
              {t("settings.apiNotConnected")}
            </Badge>
          )}
        </div>
        <div className="space-y-4 p-5">
          <Field
            label={t("settings.apiToken")}
            htmlFor="api-token"
            hint={
              language === "ru"
                ? "Wildberries — стандартный JWT-токен. Ozon — в формате Client-Id:Api-Key (например, 123456:abcd-efgh-ijkl). Токен хранится зашифрованным, никому его не передавайте."
                : "Wildberries: a standard JWT token. Ozon: Client-Id:Api-Key (e.g. 123456:abcd-efgh-ijkl). The token is stored encrypted — never share it."
            }
          >
            <div className="relative">
              <Input
                id="api-token"
                type={showToken ? "text" : "password"}
                value={tokenValue}
                onChange={(e) => handleTokenChange(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!!errorMsg}
                className="pr-20 font-mono"
              />
              <div className="absolute inset-y-0 right-1 flex items-center">
                <Button
                  icon
                  size="sm"
                  variant="ghost"
                  aria-label={showToken ? "Скрыть токен" : "Показать токен"}
                  onClick={() => setShowToken(!showToken)}
                >
                  {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                </Button>
                <Button
                  icon
                  size="sm"
                  variant="ghost"
                  aria-label="Скопировать токен"
                  onClick={copyToClipboard}
                  disabled={!tokenValue}
                >
                  {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                </Button>
              </div>
            </div>
          </Field>

          {errorMsg && (
            <div role="alert" className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">{t("settings.tokenError")}</p>
                <p>{errorMsg}</p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleSave} loading={isVerifying} disabled={!tokenInput || tokenInput === apiToken}>
              {isVerifying ? t("settings.verifying") : !apiToken ? t("settings.verifySave") : t("settings.updateToken")}
            </Button>
            <Link href="/settings/instructions" className={buttonClasses({ variant: "ghost" })}>
              {t("settings.instruction")}
              <ExternalLink size={14} />
            </Link>
          </div>
        </div>
      </Card>

      {/* Questions */}
      <Card>
        <div className="border-b border-neutral-200 px-5 py-4">
          <h2 className="text-base font-semibold text-neutral-900">{t("settings.qnaSettingsTitle")}</h2>
          <p className="mt-0.5 text-sm text-neutral-500">{t("settings.qnaSettingsDesc")}</p>
        </div>
        <div className="space-y-4 p-5">
          <Field label={t("settings.questionAnswerModeLabel")} htmlFor="qa-mode">
            <Select
              id="qa-mode"
              value={questionAnswerMode}
              onChange={(e) => setQuestionAnswerMode(e.target.value as QuestionAnswerMode)}
              disabled={questionsBusy}
              className="sm:max-w-xs"
            >
              <option value="none">{t("settings.questionAnswerModeNoNotifications")}</option>
              <option value="manual">{t("settings.questionAnswerModeManual")}</option>
              <option value="confirm">{t("settings.questionAnswerModeConfirm")}</option>
              <option value="auto">{t("settings.questionAnswerModeAuto")}</option>
            </Select>
          </Field>
          <Field label={t("settings.questionAnswerPromptLabel")} htmlFor="qa-prompt" error={questionSettingsError}>
            <Textarea
              id="qa-prompt"
              value={questionAnswerPrompt}
              onChange={(e) => setQuestionAnswerPrompt(e.target.value)}
              rows={4}
              disabled={questionsBusy}
              placeholder={t("settings.questionAnswerPromptPlaceholder")}
            />
          </Field>
          <Button onClick={handleSaveQuestionSettings} loading={isSavingQuestionSettings} disabled={isLoadingQuestionSettings}>
            {isSavingQuestionSettings ? t("settings.questionAnswerSettingsSaving") : t("settings.questionAnswerSettingsSave")}
          </Button>
        </div>
      </Card>

      <NotificationMethodsSection />

      {/* Language */}
      <Card className="flex items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">{t("settings.interfaceLanguage")}</h2>
          <p className="mt-0.5 text-sm text-neutral-500">{t("settings.selectInterfaceLanguage")}</p>
        </div>
        <Button variant="outline" onClick={toggleLanguage}>
          <FlagSwitcher />
          {language === "en" ? "English" : "Русский"}
        </Button>
      </Card>

      <HelpSection />
    </div>
  );
}
