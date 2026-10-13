import { Check } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { displayChatId, RecentChat } from "../_lib/rules";

type ChatOptionProps = {
  chat: RecentChat;
  selected: boolean;
  duplicate: boolean;
  onToggle: () => void;
  t: (key: string) => string;
};

/** Selectable row for a recent WB chat. */
export function ChatOption({ chat, selected, duplicate, onToggle, t }: ChatOptionProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500",
        selected ? "border-accent-500 bg-accent-50" : "border-neutral-200 bg-white hover:bg-neutral-50",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
          selected ? "border-accent-600 bg-accent-600 text-white" : "border-neutral-300 bg-white",
        )}
      >
        {selected && <Check size={12} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-sm font-medium text-neutral-900">{chat.clientName || t("spam.buyer")}</span>
          {duplicate && <Badge tone="warning">{t("spam.duplicateRule")}</Badge>}
        </span>
        <span className="mt-0.5 block truncate font-mono text-xs text-neutral-400">{displayChatId(chat.chatID)}</span>
        {chat.lastMessageText && (
          <span className="mt-1 block truncate text-xs text-neutral-500">«{chat.lastMessageText}»</span>
        )}
      </span>
    </button>
  );
}
