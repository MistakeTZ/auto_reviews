"use client";

import { useAppStore, Rule } from "@/store/useAppStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useState } from "react";
import { Trash2, Plus, Edit2, ChevronUp, ChevronDown } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import SubscriptionGuard from "@/components/layout/SubscriptionGuard";

export default function RulesPage() {
  const rules = useAppStore((state) => state.rules);
  const products = useAppStore((state) => state.products);
  const addRule = useAppStore((state) => state.addRule);
  const updateRule = useAppStore((state) => state.updateRule);
  const deleteRule = useAppStore((state) => state.deleteRule);
  const { t } = useTranslation();

  const [isAdding, setIsAdding] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  const [newRule, setNewRule] = useState<Omit<Rule, "id">>({
    name: "",
    target: "general",
    nmId: "",
    conditionRatingOperator: "exact",
    conditionRating: 5,
    conditionKeyword: "",
    actionType: "template",
    actionText: "",
    withVideo: false,
    withPhoto: false,
    withName: false,
    sendNotification: true,
    isEditedFeedback: false,
    isActive: true,
  });

  const handleSave = () => {
    if (newRule.name && newRule.actionText) {
      if (editingRuleId) {
        updateRule(editingRuleId, newRule);
      } else {
        addRule(newRule);
      }
      setIsAdding(false);
      setEditingRuleId(null);
      setNewRule({
        name: "",
        target: "general",
        nmId: "",
        conditionRatingOperator: "exact",
        conditionRating: 5,
        conditionKeyword: "",
        actionType: "template",
        actionText: "",
        withVideo: false,
        withPhoto: false,
        withName: false,
        sendNotification: true,
        isEditedFeedback: false,
        isActive: true,
      });
    }
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingRuleId(null);
    setNewRule({
      name: "",
      target: "general",
      nmId: "",
      conditionRatingOperator: "exact",
      conditionRating: 5,
      conditionKeyword: "",
      actionType: "template",
      actionText: "",
      withVideo: false,
      withPhoto: false,
      withName: false,
      sendNotification: true,
      isEditedFeedback: false,
      isActive: true,
    });
  };

  const startEditing = (rule: Rule) => {
    setEditingRuleId(rule.id);
    setNewRule({
      name: rule.name,
      target: rule.target,
      nmId: rule.nmId || "",
      conditionRatingOperator: rule.conditionRatingOperator,
      conditionRating: rule.conditionRating,
      conditionKeyword: rule.conditionKeyword || "",
      actionType: rule.actionType,
      actionText: rule.actionText,
      withVideo: rule.withVideo || false,
      withPhoto: rule.withPhoto || false,
      withName: rule.withName || false,
      isEditedFeedback: rule.isEditedFeedback || false,
      sendNotification: rule.sendNotification || true,
      isActive: rule.isActive !== false,
    });
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const formatOperator = (op: string) => {
    if (op === "less_than") return t("rules.lessThan");
    if (op === "more_than") return t("rules.moreThan");
    return t("rules.exactly");
  };

  const insertTagName = () => {
    const textarea = document.getElementById(
      "action-text-area",
    ) as HTMLTextAreaElement;
    if (!textarea) {
      setNewRule({ ...newRule, actionText: newRule.actionText + "[name]" });
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const before = text.substring(0, start);
    const after = text.substring(end, text.length);
    const nextValue = before + "[name]" + after;
    setNewRule({ ...newRule, actionText: nextValue });
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + 6, start + 6);
    }, 0);
  };

  const productsRecord = products as unknown as Record<
    string,
    { name?: string; title?: string }
  >;
  const productList = Array.isArray(products)
    ? products
    : Object.entries(productsRecord).map(([nmId, value]) => ({
        nmId,
        name: String(value?.name || value?.title || `WB #${nmId}`),
      }));

  // Sort rules strictly by priority DESC (highest priority has biggest priority)
  const sortedRules = [...rules].sort((a, b) => {
    return (b.priority ?? 0) - (a.priority ?? 0);
  });

  return (
    <SubscriptionGuard>
      <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8 gap-4">
          <h1 className="text-3xl font-bold text-neutral-900 tracking-tight">
            {t("rules.title")}
          </h1>
          <Button
            onClick={() => {
              if (isAdding) {
                handleCancel();
              } else {
                setIsAdding(true);
              }
            }}
            className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-semibold px-4 py-2 rounded-xl transition-all shadow-sm"
          >
            <Plus size={16} />
            {isAdding ? t("common.cancel") : t("rules.createRule")}
          </Button>
        </div>

        {isAdding && (
          <Card className="mb-8 border border-neutral-200 shadow-lg rounded-2xl bg-white overflow-hidden">
            <CardHeader className="border-b border-neutral-100 bg-neutral-50/50 py-4 px-6">
              <CardTitle className="text-lg font-bold text-brand-700">
                {editingRuleId
                  ? `${t("rules.editRule")} "${newRule.name}"`
                  : t("rules.createRule")}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-bold text-neutral-500 mb-1.5">
                  {t("rules.ruleName")}
                </label>
                <input
                  type="text"
                  value={newRule.name}
                  onChange={(e) =>
                    setNewRule({ ...newRule, name: e.target.value })
                  }
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand-500/25 focus-visible:border-brand-500 outline-none text-neutral-800 text-sm font-medium transition-all"
                  placeholder={t("rules.ruleNamePlaceholder")}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-neutral-500 mb-1.5">
                    {t("rules.target")}
                  </label>
                  <select
                    value={newRule.target}
                    onChange={(e) =>
                      setNewRule({
                        ...newRule,
                        target: e.target.value as "general" | "specific_nm",
                        nmId:
                          e.target.value === "general"
                            ? ""
                            : productList[0]?.nmId || "",
                      })
                    }
                    className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand-500/25 focus-visible:border-brand-500 outline-none text-neutral-800 text-sm font-medium transition-all cursor-pointer"
                  >
                    <option value="general">{t("rules.generalAll")}</option>
                    <option value="specific_nm">
                      {t("rules.specificProduct")}
                    </option>
                  </select>
                </div>

                {newRule.target === "specific_nm" && (
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 mb-1.5">
                      {t("rules.selectProduct")} (
                      {newRule.nmId ? newRule.nmId.split(",").length : 0}{" "}
                      {t("rules.selected")})
                    </label>
                    <div className="border border-neutral-200 rounded-xl p-3 max-h-44 overflow-y-auto space-y-2 bg-neutral-50/50">
                      {productList.map((p) => {
                        const selectedIds = newRule.nmId
                          ? newRule.nmId.split(",").map((x) => x.trim())
                          : [];
                        const isChecked = selectedIds.includes(p.nmId);
                        return (
                          <label
                            key={p.nmId}
                            className="flex items-center gap-3 cursor-pointer hover:bg-neutral-200/50 p-2 rounded-lg transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                let nextIds;
                                if (isChecked) {
                                  nextIds = selectedIds.filter(
                                    (id) => id !== p.nmId,
                                  );
                                } else {
                                  nextIds = [...selectedIds, p.nmId];
                                }
                                setNewRule({
                                  ...newRule,
                                  nmId: nextIds.join(","),
                                });
                              }}
                              className="rounded border-neutral-300 text-brand-600 focus-visible:ring-brand-500 h-4.5 w-4.5 cursor-pointer"
                            />
                            <span className="text-xs text-neutral-700 leading-tight">
                              <span className="font-bold text-neutral-900">
                                {p.name}
                              </span>{" "}
                              <span className="text-neutral-500">({p.nmId})</span>
                            </span>
                          </label>
                        );
                      })}
                      {productList.length === 0 && (
                        <p className="text-xs text-neutral-500 text-center py-4">
                          {t("rules.noProducts")}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-bold text-neutral-500 mb-1.5">
                    {t("rules.condition")}
                  </label>
                  <select
                    value={newRule.conditionRatingOperator}
                    onChange={(e) =>
                      setNewRule({
                        ...newRule,
                        conditionRatingOperator: e.target.value as
                          | "exact"
                          | "less_than"
                          | "more_than",
                      })
                    }
                    className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand-500/25 focus-visible:border-brand-500 outline-none text-neutral-800 text-sm font-medium transition-all cursor-pointer"
                  >
                    <option value="less_than">{t("rules.lessThan")}</option>
                    <option value="more_than">{t("rules.moreThan")}</option>
                    <option value="exact">{t("rules.exactly")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-500 mb-1.5">
                    {t("rules.rating")}
                  </label>
                  <select
                    value={newRule.conditionRating || 5}
                    onChange={(e) =>
                      setNewRule({
                        ...newRule,
                        conditionRating: Number(e.target.value),
                      })
                    }
                    className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand-500/25 focus-visible:border-brand-500 outline-none text-neutral-800 text-sm font-medium transition-all cursor-pointer"
                  >
                    <option value={5}>5 {t("rules.stars")}</option>
                    <option value={4}>4 {t("rules.stars")}</option>
                    <option value={3}>3 {t("rules.stars")}</option>
                    <option value={2}>2 {t("rules.stars")}</option>
                    <option value={1}>1 {t("rules.stars")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-500 mb-1.5">
                    {t("rules.keywordOptional")}
                  </label>
                  <input
                    type="text"
                    value={newRule.conditionKeyword}
                    onChange={(e) =>
                      setNewRule({
                        ...newRule,
                        conditionKeyword: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand-500/25 focus-visible:border-brand-500 outline-none text-neutral-800 text-sm font-medium transition-all"
                    placeholder={t("rules.keywordPlaceholder")}
                  />
                </div>
              </div>

              <div className="border-t border-neutral-100 pt-5 mt-2">
                <span className="block text-xs font-bold text-neutral-500 mb-3">
                  {t("rules.extraConditions")}
                </span>
                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-2.5 cursor-pointer text-sm text-neutral-700 hover:text-neutral-900 transition-colors font-medium">
                    <input
                      type="checkbox"
                      checked={!!newRule.withVideo}
                      onChange={(e) =>
                        setNewRule({ ...newRule, withVideo: e.target.checked })
                      }
                      className="rounded border-neutral-300 text-brand-600 focus-visible:ring-brand-500 h-4.5 w-4.5 cursor-pointer"
                    />
                    <span>{t("rules.withVideo")}</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer text-sm text-neutral-700 hover:text-neutral-900 transition-colors font-medium">
                    <input
                      type="checkbox"
                      checked={!!newRule.withPhoto}
                      onChange={(e) =>
                        setNewRule({ ...newRule, withPhoto: e.target.checked })
                      }
                      className="rounded border-neutral-300 text-brand-600 focus-visible:ring-brand-500 h-4.5 w-4.5 cursor-pointer"
                    />
                    <span>{t("rules.withPhoto")}</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer text-sm text-neutral-700 hover:text-neutral-900 transition-colors font-medium">
                    <input
                      type="checkbox"
                      checked={!!newRule.withName}
                      onChange={(e) =>
                        setNewRule({ ...newRule, withName: e.target.checked })
                      }
                      className="rounded border-neutral-300 text-brand-600 focus-visible:ring-brand-500 h-4.5 w-4.5 cursor-pointer"
                    />
                    <span>{t("rules.withName")}</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer text-sm text-neutral-700 hover:text-neutral-900 transition-colors font-medium">
                    <input
                      type="checkbox"
                      checked={!!newRule.isEditedFeedback}
                      onChange={(e) =>
                        setNewRule({
                          ...newRule,
                          isEditedFeedback: e.target.checked,
                        })
                      }
                      className="rounded border-neutral-300 text-brand-600 focus-visible:ring-brand-500 h-4.5 w-4.5 cursor-pointer"
                    />
                    <span>{t("rules.editedFeedback")}</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer text-sm text-neutral-700 hover:text-neutral-900 transition-colors font-medium">
                    <input
                      type="checkbox"
                      checked={!!newRule.sendNotification}
                      onChange={(e) => {
                        setNewRule({
                          ...newRule,
                          sendNotification: e.target.checked,
                        });
                      }}
                      className="rounded border-neutral-300 text-brand-600 focus-visible:ring-brand-500 h-4.5 w-4.5 cursor-pointer"
                    />
                    <span>{t("rules.sendNotification")}</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer text-sm text-neutral-700 hover:text-neutral-900 transition-colors font-medium">
                    <input
                      type="checkbox"
                      checked={newRule.isActive !== false}
                      onChange={(e) => {
                        setNewRule({
                          ...newRule,
                          isActive: e.target.checked,
                        });
                      }}
                      className="rounded border-neutral-300 text-brand-600 focus-visible:ring-brand-500 h-4.5 w-4.5 cursor-pointer"
                    />
                    <span className="font-semibold text-brand-700">{t("rules.active")}</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-500 mb-2">
                  {t("rules.actionType")}
                </label>
                <div className="flex rounded-xl overflow-hidden border border-neutral-200 w-fit p-1 bg-neutral-50">
                  <button
                    type="button"
                    onClick={() =>
                      setNewRule({ ...newRule, actionType: "template" })
                    }
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      newRule.actionType === "template"
                        ? "bg-white text-brand-700 shadow-sm"
                        : "text-neutral-600 hover:text-neutral-800"
                    }`}
                  >
                    {t("rules.actionTypeTemplate")}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNewRule({ ...newRule, actionType: "gpt" })
                    }
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      newRule.actionType === "gpt"
                        ? "bg-white text-brand-700 shadow-sm"
                        : "text-neutral-600 hover:text-neutral-800"
                    }`}
                  >
                    {t("rules.actionTypeGpt")}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-bold text-neutral-500">
                    {newRule.actionType === "gpt"
                      ? t("rules.actionPrompt")
                      : t("rules.actionReplyText")}
                  </label>
                  <button
                    type="button"
                    onClick={insertTagName}
                    className="text-xs bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 px-3 py-1.5 rounded-lg transition-all font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <span>{"{ }"}</span>
                    <span>[name]</span>
                  </button>
                </div>
                <textarea
                  id="action-text-area"
                  value={newRule.actionText}
                  onChange={(e) =>
                    setNewRule({ ...newRule, actionText: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand-500/25 focus-visible:border-brand-500 outline-none h-28 resize-none text-neutral-800 text-sm font-medium transition-all"
                  placeholder={
                    newRule.actionType === "gpt"
                      ? t("rules.actionPromptPlaceholder")
                      : t("rules.actionReplyPlaceholder")
                  }
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                {editingRuleId && (
                  <Button
                    onClick={handleCancel}
                    className="bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200 font-semibold px-5 py-2.5 rounded-xl transition-all shadow-sm"
                  >
                    {t("common.cancel")}
                  </Button>
                )}
                <Button
                  onClick={handleSave}
                  disabled={!newRule.name || !newRule.actionText}
                  className="bg-brand-600 hover:bg-brand-700 text-white font-semibold px-5 py-2.5 rounded-xl transition-all shadow-sm disabled:opacity-50 disabled:pointer-events-none"
                >
                  {editingRuleId ? t("rules.saveChanges") : t("rules.saveRule")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Rules list header controls */}
        <div className="flex justify-between items-center mb-6 bg-neutral-100 px-5 py-3.5 rounded-xl border border-neutral-200/70 shadow-sm animate-fade-in">
          <span className="text-sm font-semibold text-neutral-700">
            {t("rules.totalRules")}{" "}
            <span className="font-bold text-neutral-900 bg-white border border-neutral-200 px-2.5 py-0.5 rounded-lg ml-1 shadow-sm">
              {rules.length}
            </span>
          </span>
          <span className="text-xs text-neutral-400 font-bold hidden sm:inline">
            {t("rules.priorityHint")}
          </span>
        </div>

        <div className="space-y-4">
          {sortedRules.map((rule) => (
            <Card
              key={rule.id}
              className={`border transition-all duration-300 rounded-xl overflow-hidden ${
                rule.isActive === false
                  ? "border-neutral-200 bg-neutral-50/50 opacity-75 hover:opacity-90"
                  : "border-neutral-200 bg-white hover:border-neutral-300"
              }`}
            >
              <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex flex-row items-center flex-1 gap-4">
                  {/* Priority / Order changer panel */}
                  <div className="flex flex-col items-center justify-center bg-neutral-50 border border-neutral-200/60 p-2 rounded-xl gap-1 min-w-[70px] select-none">
                    <button
                      type="button"
                      onClick={() =>
                        updateRule(rule.id, {
                          priority: (rule.priority ?? 0) + 1,
                        })
                      }
                      className="p-1 hover:bg-neutral-200/80 rounded-md text-neutral-500 hover:text-neutral-900 transition-colors shadow-sm bg-white border border-neutral-100"
                      title={t("rules.increasePriority")}
                    >
                      <ChevronUp size={16} />
                    </button>
                    <div className="flex flex-col items-center">
                      <span className="text-xs font-bold text-neutral-400 leading-none">
                        {t("rules.priority")}
                      </span>
                      <span className="text-sm font-bold text-neutral-800 mt-0.5 leading-tight">
                        {rule.priority ?? 0}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateRule(rule.id, {
                          priority: (rule.priority ?? 0) - 1,
                        })
                      }
                      className="p-1 hover:bg-neutral-200/80 rounded-md text-neutral-500 hover:text-neutral-900 transition-colors shadow-sm bg-white border border-neutral-100"
                      title={t("rules.decreasePriority")}
                    >
                      <ChevronDown size={16} />
                    </button>
                  </div>

                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-neutral-900">
                        {rule.name}
                      </h3>
                      <span className="px-2.5 py-1 text-xs font-bold rounded-lg border bg-neutral-100 text-neutral-700 border-neutral-200">
                        {rule.target === "general"
                          ? t("rules.general")
                          : `${t("rules.productNm")} ${rule.nmId ? `(${rule.nmId.split(",").slice(0, 2).join(", ")}${rule.nmId.split(",").length > 2 ? ", ..." : ""})` : ""}`}
                      </span>
                      <span
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${
                          rule.actionType === "gpt"
                            ? "bg-brand-50 text-brand-700 border-brand-200"
                            : "bg-neutral-50 text-neutral-600 border-neutral-200"
                        }`}
                      >
                        {rule.actionType === "gpt"
                          ? t("rules.gptLabel")
                          : t("rules.actionTypeTemplate")}
                      </span>
                    </div>

                    <div className="bg-neutral-50/70 p-4 rounded-xl text-sm border border-neutral-100 flex flex-col gap-2">
                      <div>
                        <span className="font-bold text-neutral-500">
                          {t("rules.if")}
                        </span>{" "}
                        {t("rules.rating")}{" "}
                        <span className="font-bold text-neutral-800">
                          {formatOperator(
                            rule.conditionRatingOperator,
                          ).toLowerCase()}{" "}
                          {rule.conditionRating} {t("rules.stars")}
                        </span>
                        {rule.conditionKeyword && (
                          <span>
                            {" "}
                            {t("dashboard.andContains")}{" "}
                            <span className="font-bold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-lg ml-1 shadow-sm">
                              &quot;{rule.conditionKeyword}&quot;
                            </span>
                          </span>
                        )}
                      </div>

                      {(rule.withVideo ||
                        rule.withPhoto ||
                        rule.withName ||
                        rule.isEditedFeedback ||
                        rule.sendNotification) && (
                        <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-neutral-200/50">
                          {rule.withVideo && (
                            <span className="bg-brand-50 text-brand-700 border border-brand-200 px-2.5 py-0.5 rounded-lg text-xs font-bold shadow-sm">
                              {t("rules.withVideo")}
                            </span>
                          )}
                          {rule.withPhoto && (
                            <span className="bg-brand-50 text-brand-700 border border-brand-200 px-2.5 py-0.5 rounded-lg text-xs font-bold shadow-sm">
                              {t("rules.withPhoto")}
                            </span>
                          )}
                          {rule.withName && (
                            <span className="bg-brand-50 text-brand-700 border border-brand-200 px-2.5 py-0.5 rounded-lg text-xs font-bold shadow-sm">
                              {t("rules.withName")}
                            </span>
                          )}
                          {rule.isEditedFeedback && (
                            <span className="bg-brand-50 text-brand-700 border border-brand-200 px-2.5 py-0.5 rounded-lg text-xs font-bold shadow-sm">
                              {t("rules.editedFeedback")}
                            </span>
                          )}
                          {rule.sendNotification && (
                            <span className="bg-brand-50 text-brand-700 border border-brand-200 px-2.5 py-0.5 rounded-lg text-xs font-bold shadow-sm">
                              {t("rules.sendNotification")}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="bg-neutral-50 p-4 rounded-xl text-sm border border-neutral-200 shadow-sm">
                      <span className="font-bold text-neutral-600 block mb-1 text-xs">
                        {rule.actionType === "gpt"
                          ? t("rules.actionPrompt")
                          : t("rules.thenReplyWith")}
                      </span>
                      <span className="text-neutral-700 font-medium whitespace-pre-wrap">
                        {rule.actionText}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="sm:pl-6 border-t sm:border-t-0 sm:border-l border-neutral-100 pt-4 sm:pt-0 flex flex-row sm:flex-col gap-2 min-w-[150px] items-center sm:items-stretch">
                  <div className="flex items-center justify-between gap-2 px-1 mb-1 w-full sm:w-auto">
                    <span className={`text-xs font-bold ${rule.isActive !== false ? "text-emerald-600" : "text-neutral-400"}`}>
                      {rule.isActive !== false ? t("rules.active") : t("rules.inactive")}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateRule(rule.id, { isActive: rule.isActive === false })}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none ${
                        rule.isActive !== false ? "bg-emerald-500" : "bg-neutral-300"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          rule.isActive !== false ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditing(rule)}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-neutral-50 hover:bg-neutral-100 text-neutral-700 border border-neutral-200 font-semibold px-4 py-2 rounded-xl transition-all shadow-sm text-xs"
                    style={{ flex: "2", minWidth: "50px" }}
                  >
                    <Edit2 size={14} />
                    <span className="hidden sm:inline">{t("rules.edit")}</span>
                  </button>
                  <Button
                    variant="danger"
                    onClick={() => deleteRule(rule.id)}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-semibold px-4 py-2 rounded-xl transition-all shadow-sm text-xs"
                    style={{ flex: "1", minWidth: "50px" }}
                  >
                    <Trash2 size={14} />
                    <span className="hidden sm:inline">{t("common.delete")}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          {rules.length === 0 && !isAdding && (
            <div className="text-center py-20 text-neutral-500 bg-white rounded-2xl border-2 border-dashed border-neutral-200 shadow-sm">
              <span className="text-4xl block mb-2">📋</span>
              <span className="text-sm font-semibold">
                {t("rules.noRules")}
              </span>
            </div>
          )}
        </div>
      </div>
    </SubscriptionGuard>
  );
}
