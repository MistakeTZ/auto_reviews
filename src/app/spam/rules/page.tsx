"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Megaphone, SearchX } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/Button";
import { PageHeader, EmptyState, Skeleton } from "@/components/ui/States";
import { toast, confirmDialog } from "@/components/ui/Feedback";
import SubscriptionGuard from "@/components/layout/SubscriptionGuard";
import { SpamRule, SpamTemplate, SpamSentMessage } from "../types";
import { ChatChoice, filterAndSortRules, RecentChat, RuleFilters } from "./_lib/rules";
import { RuleForm, RuleFormMode } from "./_components/RuleForm";
import { RuleCard } from "./_components/RuleCard";
import { RulesToolbar } from "./_components/RulesToolbar";
import { AddChatsModal } from "./_components/AddChatsModal";

export default function SpamRulesPage() {
  const { jwtToken } = useAppStore();
  const { t } = useTranslation();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

  const [rules, setRules] = useState<SpamRule[]>([]);
  const [globalTemplates, setGlobalTemplates] = useState<SpamTemplate[]>([]);
  const [sentHistory, setSentHistory] = useState<Record<number, SpamSentMessage[]>>({});
  const [loadingRules, setLoadingRules] = useState(false);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const [formMode, setFormMode] = useState<RuleFormMode | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [filters, setFilters] = useState<RuleFilters>({ status: "all", query: "", sortBy: "last_sent" });
  const [expandedRules, setExpandedRules] = useState<Record<number, boolean>>({});
  const [addChatsRule, setAddChatsRule] = useState<SpamRule | null>(null);

  const [recentChats, setRecentChats] = useState<RecentChat[]>([]);
  const [loadingRecentChats, setLoadingRecentChats] = useState(false);
  const [recentChatsError, setRecentChatsError] = useState("");

  const loadRecentChats = useCallback(async () => {
    if (!jwtToken) return;
    setLoadingRecentChats(true);
    setRecentChatsError("");
    try {
      const res = await fetch(`${API_URL}/chats/recent`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setRecentChats(data);
      } else {
        const errData = await res.json().catch(() => ({}));
        setRecentChatsError(errData.detail || "Failed to load recent chats.");
      }
    } catch {
      setRecentChatsError("Failed to fetch recent chats.");
    } finally {
      setLoadingRecentChats(false);
    }
  }, [jwtToken, API_URL]);

  const loadRules = useCallback(
    async (silent = false) => {
      if (!jwtToken) return;
      if (!silent) setLoadingRules(true);
      try {
        const res = await fetch(`${API_URL}/chats/rules`, {
          headers: { Authorization: `Bearer ${jwtToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          setRules(data);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!silent) setLoadingRules(false);
      }
    },
    [jwtToken, API_URL],
  );

  const loadTemplates = useCallback(async () => {
    if (!jwtToken) return;
    setLoadingTemplates(true);
    try {
      const res = await fetch(`${API_URL}/chats/templates`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setGlobalTemplates(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingTemplates(false);
    }
  }, [jwtToken, API_URL]);

  const fetchRuleHistory = async (ruleId: number) => {
    if (!jwtToken) return;
    try {
      const res = await fetch(
        `${API_URL}/chats/sent-messages?rule_id=${ruleId}`,
        {
          headers: { Authorization: `Bearer ${jwtToken}` },
        },
      );
      if (res.ok) {
        const data = await res.json();
        setSentHistory((prev) => ({ ...prev, [ruleId]: data }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (jwtToken) {
      setTimeout(() => {
        loadRules();
        loadTemplates();
      }, 0);
    }
  }, [jwtToken, loadRules, loadTemplates]);

  const openForm = (mode: RuleFormMode) => {
    setFormMode(mode);
    setFormKey((k) => k + 1);
    loadRecentChats();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hideHistory = (ruleId: number) =>
    setSentHistory((prev) => {
      const next = { ...prev };
      delete next[ruleId];
      return next;
    });

  const toggleRuleActive = async (rule: SpamRule) => {
    // Optimistic update
    setRules((prev) =>
      prev.map((r) =>
        r.id === rule.id ? { ...r, is_active: !rule.is_active } : r,
      ),
    );
    try {
      const res = await fetch(`${API_URL}/chats/rules/${rule.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtToken}`,
        },
        body: JSON.stringify({
          is_active: !rule.is_active,
        }),
      });
      if (res.ok) {
        await loadRules(true);
      } else {
        await loadRules();
      }
    } catch (e) {
      console.error(e);
      await loadRules();
    }
  };

  const handleDeleteRule = async (id: number) => {
    if (!(await confirmDialog({ title: t("common.deleteConfirmTitle"), danger: true }))) return;
    // Optimistic delete
    setRules((prev) => prev.filter((r) => r.id !== id));
    try {
      const res = await fetch(`${API_URL}/chats/rules/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      if (res.ok) {
        await loadRules(true);
      } else {
        await loadRules();
      }
    } catch (e) {
      console.error(e);
      await loadRules();
    }
  };

  const toggleRuleChatActive = async (ruleId: number, chatId: string) => {
    // Optimistic update
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? {
              ...r,
              chats: r.chats?.map((c) =>
                c.chat_id === chatId ? { ...c, is_active: !c.is_active } : c,
              ),
            }
          : r,
      ),
    );
    try {
      const res = await fetch(
        `${API_URL}/chats/rules/${ruleId}/chats/${encodeURIComponent(chatId)}/toggle`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${jwtToken}`,
          },
        },
      );
      if (res.ok) {
        await loadRules(true);
      } else {
        toast.error(t("common.error"));
        await loadRules();
      }
    } catch {
      toast.error(t("auth.connectionError"));
      await loadRules();
    }
  };

  const deleteRuleChat = async (ruleId: number, chatId: string) => {
    if (!(await confirmDialog({ title: t("spam.confirmDeleteChat"), danger: true }))) return;
    // Optimistic update
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? {
              ...r,
              chats: r.chats?.filter((c) => c.chat_id !== chatId),
            }
          : r,
      ),
    );
    try {
      const res = await fetch(
        `${API_URL}/chats/rules/${ruleId}/chats/${encodeURIComponent(chatId)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${jwtToken}`,
          },
        },
      );
      if (res.ok) {
        await loadRules(true);
      } else {
        toast.error(t("common.error"));
        await loadRules();
      }
    } catch {
      toast.error(t("auth.connectionError"));
      await loadRules();
    }
  };

  const handleAddChatsSubmit = async (chats: ChatChoice[]) => {
    if (!addChatsRule) return;
    try {
      const res = await fetch(`${API_URL}/chats/rules/${addChatsRule.id}/chats`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtToken}`,
        },
        body: JSON.stringify({
          chats: chats.map((c) => ({
            chat_id: c.chatID,
            client_name: c.clientName || null,
          })),
        }),
      });
      if (res.ok) {
        setAddChatsRule(null);
        await loadRules(true);
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.detail || t("common.error"));
      }
    } catch {
      toast.error(t("auth.connectionError"));
    }
  };

  const visibleRules = filterAndSortRules(rules, filters);

  return (
    <SubscriptionGuard>
      <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-4xl mx-auto space-y-6">
        <PageHeader
          title={t("spam.rulesTab")}
          description={rules.length > 0 ? `${t("spam.totalSpamRules")} ${rules.length}` : undefined}
          actions={
            formMode ? (
              <Button variant="outline" onClick={() => setFormMode(null)}>
                {t("common.cancel")}
              </Button>
            ) : (
              <Button variant="accent" onClick={() => openForm({ kind: "create" })}>
                <Plus size={16} />
                {t("spam.createRule")}
              </Button>
            )
          }
        />

        {formMode && (
          <RuleForm
            key={formKey}
            mode={formMode}
            rules={rules}
            globalTemplates={globalTemplates}
            loadingTemplates={loadingTemplates}
            recentChats={recentChats}
            loadingRecentChats={loadingRecentChats}
            recentChatsError={recentChatsError}
            onCancel={() => setFormMode(null)}
            onSaved={async () => {
              setFormMode(null);
              toast.success(t("common.saved"));
              await loadRules();
            }}
            t={t}
          />
        )}

        {rules.length > 0 && <RulesToolbar filters={filters} onChange={setFilters} t={t} />}

        {loadingRules ? (
          <div className="space-y-4">
            <Skeleton className="h-56" />
            <Skeleton className="h-56" />
          </div>
        ) : rules.length === 0 ? (
          !formMode && (
            <EmptyState
              icon={<Megaphone size={28} />}
              title={t("spam.noRulesCreated")}
              action={
                <Button variant="accent" onClick={() => openForm({ kind: "create" })}>
                  <Plus size={16} />
                  {t("spam.createRule")}
                </Button>
              }
              className="rounded-2xl border border-dashed border-neutral-300"
            />
          )
        ) : visibleRules.length === 0 ? (
          <EmptyState icon={<SearchX size={28} />} title={t("spam.noRulesMatchFilters")} />
        ) : (
          <div className="space-y-4">
            {visibleRules.map((rule) => (
              <RuleCard
                key={rule.id}
                rule={rule}
                history={sentHistory[rule.id]}
                expanded={!!expandedRules[rule.id]}
                onToggleExpanded={() => setExpandedRules((prev) => ({ ...prev, [rule.id]: !prev[rule.id] }))}
                onToggleActive={() => toggleRuleActive(rule)}
                onCopy={() => openForm({ kind: "create", from: rule })}
                onEdit={() => openForm({ kind: "edit", rule })}
                onDelete={() => handleDeleteRule(rule.id)}
                onShowHistory={() => fetchRuleHistory(rule.id)}
                onHideHistory={() => hideHistory(rule.id)}
                onAddChats={() => {
                  setAddChatsRule(rule);
                  loadRecentChats();
                }}
                onToggleChat={(chatId) => toggleRuleChatActive(rule.id, chatId)}
                onDeleteChat={(chatId) => deleteRuleChat(rule.id, chatId)}
                t={t}
              />
            ))}
          </div>
        )}

        {addChatsRule && (
          <AddChatsModal
            key={addChatsRule.id}
            rule={addChatsRule}
            rules={rules}
            recentChats={recentChats}
            loading={loadingRecentChats}
            error={recentChatsError}
            onClose={() => setAddChatsRule(null)}
            onSubmit={handleAddChatsSubmit}
            t={t}
          />
        )}
      </div>
    </SubscriptionGuard>
  );
}
