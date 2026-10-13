"use client";

import { useEffect, useState } from "react";
import { Check, Clock, Info, Loader2, Plus, Trash2, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select, Field } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { toast } from "@/components/ui/Feedback";
import { cn } from "@/lib/cn";
import { SpamRule, SpamTemplate } from "../../types";
import {
  ChatChoice,
  chatHasRule,
  DEFAULT_HOURS,
  DEFAULT_SCHEDULE,
  displayChatId,
  FrequencyType,
  normalizeChatId,
  RecentChat,
  Schedule,
  scheduleFromRule,
  scheduleToPayload,
} from "../_lib/rules";
import { ChatOption } from "./ChatOption";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

export type RuleFormMode = { kind: "create"; from?: SpamRule } | { kind: "edit"; rule: SpamRule };

type RuleFormProps = {
  mode: RuleFormMode;
  rules: SpamRule[];
  globalTemplates: SpamTemplate[];
  loadingTemplates: boolean;
  recentChats: RecentChat[];
  loadingRecentChats: boolean;
  recentChatsError: string;
  onCancel: () => void;
  onSaved: () => Promise<void>;
  t: (key: string) => string;
};

const clampHour = (value: string) => Math.min(23, Math.max(0, parseInt(value) || 0));

export function RuleForm({
  mode,
  rules,
  globalTemplates,
  loadingTemplates,
  recentChats,
  loadingRecentChats,
  recentChatsError,
  onCancel,
  onSaved,
  t,
}: RuleFormProps) {
  const jwtToken = useAppStore((s) => s.jwtToken);
  const source = mode.kind === "edit" ? mode.rule : mode.from;
  const editing = mode.kind === "edit" ? mode.rule : null;

  const [schedule, setSchedule] = useState<Schedule>(() => (source ? scheduleFromRule(source) : DEFAULT_SCHEDULE));
  const [spamNotEndlessly, setSpamNotEndlessly] = useState(source ? !source.spam_endlessly : true);
  const [ruleActive, setRuleActive] = useState(source ? source.is_active : true);
  const [globalTplIds, setGlobalTplIds] = useState<number[]>(
    () => source?.templates.filter((tpl) => tpl.is_global).map((tpl) => tpl.id) ?? [],
  );
  const [specificTexts, setSpecificTexts] = useState<string[]>(
    () => source?.templates.filter((tpl) => !tpl.is_global).map((tpl) => tpl.text) ?? [],
  );
  const [newSpecificText, setNewSpecificText] = useState("");

  const [selectedChats, setSelectedChats] = useState<ChatChoice[]>([]);
  const [isManualInput, setIsManualInput] = useState(false);
  const [chatId, setChatId] = useState("");
  const [clientName, setClientName] = useState("");
  const [validatingChat, setValidatingChat] = useState(false);
  const [chatValidationMsg, setChatValidationMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const patchSchedule = (patch: Partial<Schedule>) => setSchedule((prev) => ({ ...prev, ...patch }));

  // Debounced lookup of a manually entered chat ID
  useEffect(() => {
    if (!isManualInput || !chatId.trim()) return;
    const timer = setTimeout(async () => {
      setValidatingChat(true);
      setChatValidationMsg(t("spam.checkingChat"));
      const normalized = normalizeChatId(chatId);
      try {
        const res = await fetch(`${API_URL}/chats/validate-id?chat_id=${encodeURIComponent(normalized)}`, {
          headers: { Authorization: `Bearer ${jwtToken}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setChatValidationMsg(data.detail || t("common.error"));
        } else if (data.found) {
          setClientName(data.clientName);
          setChatValidationMsg(
            rules.some((r) => r.chat_id === normalized)
              ? `${t("spam.duplicateRule")} (${t("spam.chatAlreadyHasRule")})`
              : "",
          );
        } else {
          setClientName("");
          setChatValidationMsg(t("spam.chatNotFound"));
        }
      } catch {
        setChatValidationMsg(t("auth.connectionError"));
      } finally {
        setValidatingChat(false);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [chatId, isManualInput, jwtToken, t, rules]);

  const resetManual = () => {
    setChatId("");
    setClientName("");
    setChatValidationMsg("");
  };

  const addManualChat = () => {
    const normalized = normalizeChatId(chatId);
    if (!selectedChats.some((c) => c.chatID === normalized)) {
      setSelectedChats((prev) => [...prev, { chatID: normalized, clientName: clientName || "Покупатель" }]);
    }
    resetManual();
  };

  const toggleChat = (chat: RecentChat) =>
    setSelectedChats((prev) =>
      prev.some((c) => c.chatID === chat.chatID)
        ? prev.filter((c) => c.chatID !== chat.chatID)
        : [...prev, { chatID: chat.chatID, clientName: chat.clientName }],
    );

  const selectAllRecent = () =>
    setSelectedChats((prev) => [
      ...prev,
      ...recentChats
        .filter((rc) => !prev.some((c) => c.chatID === rc.chatID))
        .map((rc) => ({ chatID: rc.chatID, clientName: rc.clientName })),
    ]);

  const addSpecificText = () => {
    if (!newSpecificText.trim()) return;
    setSpecificTexts((prev) => [...prev, newSpecificText.trim()]);
    setNewSpecificText("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const chats = [...selectedChats];
    if (!editing) {
      if (isManualInput && chatId.trim()) {
        const normalized = normalizeChatId(chatId);
        if (!chats.some((c) => c.chatID === normalized)) {
          chats.push({ chatID: normalized, clientName: clientName || "Покупатель" });
        }
      }
      if (chats.length === 0) {
        toast.error(t("spam.noChatsSelected"));
        return;
      }
    }

    const common = {
      ...scheduleToPayload(schedule),
      spam_endlessly: !spamNotEndlessly,
      is_active: ruleActive,
      template_ids: globalTplIds,
      specific_templates: specificTexts,
    };

    setSaving(true);
    try {
      const res = await fetch(editing ? `${API_URL}/chats/rules/${editing.id}` : `${API_URL}/chats/rules/bulk`, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwtToken}` },
        body: JSON.stringify(
          editing
            ? common
            : { ...common, chats: chats.map((c) => ({ chat_id: c.chatID, client_name: c.clientName || null })) },
        ),
      });
      if (res.ok) {
        await onSaved();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.detail || t("common.error"));
      }
    } catch {
      toast.error(t("auth.connectionError"));
    } finally {
      setSaving(false);
    }
  };

  const canSubmit =
    !!editing || selectedChats.length > 0 || (isManualInput && !!chatId.trim() && !validatingChat && !!clientName);

  return (
    <Card>
      <form onSubmit={handleSubmit}>
        <div className="border-b border-neutral-200 px-5 py-4">
          <h2 className="text-base font-semibold text-neutral-900">
            {editing ? t("spam.editRule") : t("spam.createRule")}
          </h2>
        </div>

        <div className="space-y-6 p-5">
          {/* Chats */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-neutral-800">{t("spam.chatId")}</h3>
              {!editing && (
                <button
                  type="button"
                  onClick={() => {
                    setIsManualInput(!isManualInput);
                    resetManual();
                  }}
                  className="text-sm text-accent-700 hover:underline"
                >
                  {isManualInput ? t("spam.chooseFromRecentChats") : t("spam.enterIdManually")}
                </button>
              )}
            </div>

            {editing ? (
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm">
                {editing.chats && editing.chats.length > 1 ? (
                  <>
                    <p className="font-medium text-neutral-900">
                      {t("spam.ruleNumber")} #{editing.id}
                    </p>
                    <p className="text-neutral-500">
                      {t("spam.linkedChats")}: {editing.chats.length}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-medium text-neutral-900">{editing.client_name || t("spam.buyer")}</p>
                    <p className="font-mono text-xs text-neutral-500">{displayChatId(editing.chat_id)}</p>
                  </>
                )}
              </div>
            ) : isManualInput ? (
              <div className="grid items-start gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex gap-2">
                    <Input
                      value={chatId}
                      onChange={(e) => {
                        setChatId(e.target.value);
                        if (!e.target.value.trim()) resetManual();
                      }}
                      placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"
                      aria-label={t("spam.chatId")}
                      className="font-mono"
                    />
                    <Button variant="outline" disabled={!chatId.trim() || validatingChat} onClick={addManualChat}>
                      {t("spam.addToList")}
                    </Button>
                  </div>
                  {validatingChat ? (
                    <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                      <Loader2 size={12} className="animate-spin" />
                      {t("spam.checkingChat")}
                    </p>
                  ) : (
                    chatValidationMsg && (
                      <p className={cn("text-xs", clientName ? "text-emerald-700" : "text-amber-700")}>
                        {chatValidationMsg}
                      </p>
                    )
                  )}
                </div>
                <Input value={clientName} readOnly placeholder={t("spam.clientName")} aria-label={t("spam.clientName")} />
              </div>
            ) : loadingRecentChats ? (
              <p className="flex items-center gap-2 py-6 text-sm text-neutral-500">
                <Loader2 size={16} className="animate-spin" />
                {t("spam.loadingRecentChats")}
              </p>
            ) : recentChatsError ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{recentChatsError}</p>
            ) : recentChats.length === 0 ? (
              <p className="rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">
                {t("spam.noRecentChatsFound")}
              </p>
            ) : (
              <>
                <div className="flex justify-end">
                  <button type="button" onClick={selectAllRecent} className="text-sm text-accent-700 hover:underline">
                    {t("spam.selectAll")}
                  </button>
                </div>
                <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {recentChats.map((chat) => (
                    <ChatOption
                      key={chat.chatID}
                      chat={chat}
                      selected={selectedChats.some((c) => c.chatID === chat.chatID)}
                      duplicate={chatHasRule(rules, chat.chatID)}
                      onToggle={() => toggleChat(chat)}
                      t={t}
                    />
                  ))}
                </div>
              </>
            )}

            {!editing && selectedChats.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-600">
                    {t("spam.selectedChats")}: {selectedChats.length}
                  </span>
                  <button type="button" onClick={() => setSelectedChats([])} className="text-red-600 hover:underline">
                    {t("spam.clearAll")}
                  </button>
                </div>
                <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                  {selectedChats.map((chat) => (
                    <span
                      key={chat.chatID}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border bg-white py-1 pl-2 pr-1 text-xs",
                        chatHasRule(rules, chat.chatID) ? "border-amber-300" : "border-neutral-200",
                      )}
                    >
                      <span className="font-medium text-neutral-800">{chat.clientName}</span>
                      <span className="font-mono text-neutral-400">{displayChatId(chat.chatID)}</span>
                      <button
                        type="button"
                        aria-label={t("common.delete")}
                        onClick={() => setSelectedChats((prev) => prev.filter((c) => c.chatID !== chat.chatID))}
                        className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-red-600"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Schedule */}
          <section className="space-y-3 border-t border-neutral-200 pt-5">
            <h3 className="text-sm font-medium text-neutral-800">{t("spam.scheduleSettingsTitle")}</h3>
            <div className="grid items-end gap-3 md:grid-cols-2">
              <Field label={t("spam.frequency")} htmlFor="frequency">
                <Select
                  id="frequency"
                  value={schedule.frequencyType}
                  onChange={(e) => {
                    const next = e.target.value as FrequencyType;
                    patchSchedule({
                      frequencyType: next,
                      ...(DEFAULT_HOURS[next] ? { sendHoursInput: DEFAULT_HOURS[next] } : {}),
                    });
                  }}
                >
                  <option value="four_times">{t("spam.fourTimesDaily")}</option>
                  <option value="three_times">{t("spam.threeTimesDaily")}</option>
                  <option value="twice">{t("spam.twiceDaily")}</option>
                  <option value="once">{t("spam.onceDaily")}</option>
                  <option value="custom_days">{t("spam.everyNDays")}</option>
                </Select>
              </Field>

              {schedule.frequencyType === "custom_days" || schedule.frequencyType === "once" ? (
                <div className="grid grid-cols-2 items-end gap-3">
                  {schedule.frequencyType === "custom_days" && (
                    <Field label={t("spam.intervalDays")} htmlFor="interval-days">
                      <Input
                        id="interval-days"
                        type="number"
                        min={1}
                        value={schedule.intervalDays}
                        onChange={(e) => patchSchedule({ intervalDays: Math.max(1, parseInt(e.target.value) || 1) })}
                      />
                    </Field>
                  )}
                  <Field label={t("spam.specificHourLabel")} htmlFor="specific-hour">
                    <Input
                      id="specific-hour"
                      type="number"
                      min={0}
                      max={23}
                      value={schedule.specificHour}
                      onChange={(e) => patchSchedule({ specificHour: clampHour(e.target.value) })}
                    />
                  </Field>
                </div>
              ) : (
                <Field label={t("spam.sendHoursLabel")} htmlFor="send-hours">
                  <Input
                    id="send-hours"
                    value={schedule.sendHoursInput}
                    onChange={(e) => patchSchedule({ sendHoursInput: e.target.value })}
                    placeholder="9,13,17,21"
                  />
                </Field>
              )}
            </div>

            <div className="flex gap-3 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">
              <Info size={16} className="mt-0.5 shrink-0 text-neutral-400" />
              <div className="space-y-1">
                <p className="font-medium text-neutral-800">{t("spam.triggersInstructionsTitle")}</p>
                <ul className="list-disc space-y-0.5 pl-4">
                  <li>{t("spam.timeRange")}</li>
                  <li>{t("spam.triggerInstructionOnce")}</li>
                  <li>{t("spam.triggerInstructionEndless")}</li>
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-800">
                <input
                  type="checkbox"
                  checked={spamNotEndlessly}
                  onChange={(e) => setSpamNotEndlessly(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 accent-accent-600"
                />
                {t("spam.spamEndlessly")}
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-800">
                <input
                  type="checkbox"
                  checked={ruleActive}
                  onChange={(e) => setRuleActive(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 accent-accent-600"
                />
                {t("spam.active")}
              </label>
            </div>
          </section>

          {/* Templates */}
          <section className="grid gap-6 border-t border-neutral-200 pt-5 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-neutral-800">{t("spam.globalTemplates")}</h3>
                <button
                  type="button"
                  onClick={() => setGlobalTplIds(globalTemplates.map((tpl) => tpl.id))}
                  disabled={globalTemplates.length === 0 || globalTplIds.length === globalTemplates.length}
                  className="text-sm text-accent-700 hover:underline disabled:text-neutral-400 disabled:no-underline"
                >
                  {t("spam.selectAll")}
                </button>
              </div>
              {loadingTemplates ? (
                <Loader2 size={18} className="mx-auto my-6 animate-spin text-neutral-400" />
              ) : globalTemplates.length === 0 ? (
                <p className="rounded-lg border border-dashed border-neutral-300 p-4 text-center text-sm text-neutral-500">
                  {t("spam.noTemplatesCreated")}
                </p>
              ) : (
                <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-neutral-200 p-1.5">
                  {globalTemplates.map((tpl) => (
                    <label key={tpl.id} className="flex cursor-pointer items-start gap-2.5 rounded-md p-2 hover:bg-neutral-50">
                      <input
                        type="checkbox"
                        checked={globalTplIds.includes(tpl.id)}
                        onChange={() =>
                          setGlobalTplIds((prev) =>
                            prev.includes(tpl.id) ? prev.filter((x) => x !== tpl.id) : [...prev, tpl.id],
                          )
                        }
                        className="mt-0.5 h-4 w-4 rounded border-neutral-300 accent-accent-600"
                      />
                      <span className="text-sm text-neutral-800">
                        {tpl.text}
                        {tpl.start_hour !== null && (
                          <span className="mt-0.5 flex items-center gap-1 text-xs text-neutral-500">
                            <Clock size={11} />
                            {tpl.start_hour}:00–{tpl.end_hour}:00 МСК
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium text-neutral-800">{t("spam.specificTemplates")}</h3>
              <div className="flex gap-2">
                <Input
                  value={newSpecificText}
                  onChange={(e) => setNewSpecificText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSpecificText();
                    }
                  }}
                  placeholder={t("spam.templateTextPlaceholder")}
                  aria-label={t("spam.specificTemplates")}
                />
                <Button variant="outline" onClick={addSpecificText} disabled={!newSpecificText.trim()}>
                  <Plus size={14} />
                  {t("spam.add")}
                </Button>
              </div>
              {specificTexts.length === 0 ? (
                <p className="rounded-lg border border-dashed border-neutral-300 p-4 text-center text-sm text-neutral-500">
                  {t("spam.noSpecificTemplates")}
                </p>
              ) : (
                <ul className="max-h-44 divide-y divide-neutral-100 overflow-y-auto rounded-lg border border-neutral-200">
                  {specificTexts.map((text, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                      <span className="truncate text-neutral-800">{text}</span>
                      <Button
                        icon
                        size="sm"
                        variant="ghost"
                        aria-label={t("common.delete")}
                        onClick={() => setSpecificTexts((prev) => prev.filter((_, i) => i !== idx))}
                        className="hover:text-red-600"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-neutral-200 px-5 py-3">
          {!editing && selectedChats.length > 0 && (
            <Badge tone="accent" className="mr-auto">
              <Check size={12} />
              {selectedChats.length}
            </Badge>
          )}
          <Button variant="outline" onClick={onCancel} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="accent" loading={saving} disabled={!canSubmit}>
            {t("spam.saveRule")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
