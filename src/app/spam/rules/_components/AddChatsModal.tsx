"use client";

import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SpamRule } from "../../types";
import { ChatChoice, chatHasRule, matchesChatQuery, RecentChat } from "../_lib/rules";
import { ChatOption } from "./ChatOption";

type AddChatsModalProps = {
  rule: SpamRule | null;
  rules: SpamRule[];
  recentChats: RecentChat[];
  loading: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (chats: ChatChoice[]) => Promise<void>;
  t: (key: string) => string;
};

export function AddChatsModal({ rule, rules, recentChats, loading, error, onClose, onSubmit, t }: AddChatsModalProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ChatChoice[]>([]);
  const [saving, setSaving] = useState(false);

  const available = recentChats.filter(
    (chat) => matchesChatQuery(chat, query) && !rule?.chats?.some((c) => c.chat_id === chat.chatID),
  );

  const toggle = (chat: RecentChat) =>
    setSelected((prev) =>
      prev.some((c) => c.chatID === chat.chatID)
        ? prev.filter((c) => c.chatID !== chat.chatID)
        : [...prev, { chatID: chat.chatID, clientName: chat.clientName }],
    );

  const submit = async () => {
    setSaving(true);
    try {
      await onSubmit(selected);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!rule}
      onClose={onClose}
      title={t("spam.addChatsModalTitle")}
      closeLabel={t("common.close")}
      className="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="accent" disabled={selected.length === 0} loading={saving} onClick={submit}>
            {t("common.save")}
            {selected.length > 0 && ` (${selected.length})`}
          </Button>
        </>
      }
    >
      <p className="-mt-2 mb-4 text-sm text-neutral-500">{t("spam.addChatsModalDesc")}</p>
      <div className="relative mb-3">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("spam.searchChatsPlaceholder")}
          aria-label={t("spam.searchChatsPlaceholder")}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-neutral-500">
          <Loader2 size={16} className="animate-spin" />
          {t("spam.loadingRecentChats")}
        </div>
      ) : error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      ) : available.length === 0 ? (
        <p className="py-10 text-center text-sm text-neutral-500">{t("spam.noChatsToSelect")}</p>
      ) : (
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {available.map((chat) => (
            <ChatOption
              key={chat.chatID}
              chat={chat}
              selected={selected.some((c) => c.chatID === chat.chatID)}
              duplicate={chatHasRule(rules, chat.chatID)}
              onToggle={() => toggle(chat)}
              t={t}
            />
          ))}
        </div>
      )}
    </Modal>
  );
}
