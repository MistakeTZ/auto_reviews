import { ChevronDown, Clock, Copy, Edit2, History, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { formatDateTime } from "@/lib/formatDateTime";
import { cn } from "@/lib/cn";
import { SpamRule, SpamSentMessage } from "../../types";
import { displayChatId, shortChatId, sortRuleChats, wbChatUrl } from "../_lib/rules";

type RuleCardProps = {
  rule: SpamRule;
  history?: SpamSentMessage[];
  expanded: boolean;
  onToggleExpanded: () => void;
  onToggleActive: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onShowHistory: () => void;
  onHideHistory: () => void;
  onAddChats: () => void;
  onToggleChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  t: (key: string) => string;
};

export function RuleCard({
  rule,
  history,
  expanded,
  onToggleExpanded,
  onToggleActive,
  onCopy,
  onEdit,
  onDelete,
  onShowHistory,
  onHideHistory,
  onAddChats,
  onToggleChat,
  onDeleteChat,
  t,
}: RuleCardProps) {
  const chats = rule.chats || [];
  const multi = chats.length > 1;
  const mainChatId = chats[0]?.chat_id || rule.chat_id;

  const clients = multi
    ? chats
        .slice(0, 3)
        .map((c) => c.client_name || t("spam.buyer"))
        .join(", ") + (chats.length > 3 ? "…" : "")
    : chats[0]?.client_name || rule.client_name || t("spam.buyer");

  const frequency =
    rule.frequency_type === "days"
      ? `${t("spam.every")} ${rule.interval_days} ${t("spam.daysShort")} ${t("spam.atHour")} ${rule.send_hours}:00`
      : `${rule.send_hours.split(",").length} ${t("spam.timesDaily")} · ${rule.send_hours
          .split(",")
          .map((h) => `${h.trim()}:00`)
          .join(", ")}`;

  return (
    <Card className={cn(!rule.is_active && "bg-neutral-50")}>
      <div className="flex flex-col gap-4 p-5">
        {/* Title row */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {multi ? (
                <h3 className="text-base font-semibold text-neutral-900">
                  {t("spam.ruleNumber")} #{rule.id}
                  <span className="ml-1.5 font-normal text-neutral-500">
                    · {t("spam.linkedChats")}: {chats.length}
                  </span>
                </h3>
              ) : (
                <h3 className="font-mono text-sm font-semibold" title={displayChatId(mainChatId)}>
                  <a
                    href={wbChatUrl(mainChatId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-900 hover:text-accent-700 hover:underline"
                  >
                    {shortChatId(mainChatId)}
                  </a>
                </h3>
              )}
              <Badge tone={rule.is_active ? "success" : "neutral"}>
                {rule.is_active ? t("common.active") : t("spam.pausedRules")}
              </Badge>
            </div>
            <p className="text-sm text-neutral-600">{clients}</p>
          </div>
          <Switch
            checked={rule.is_active}
            onChange={onToggleActive}
            label={rule.is_active ? t("rules.active") : t("rules.inactive")}
            tone="accent"
            className="mt-1"
          />
        </div>

        {/* Schedule */}
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-neutral-500">{t("spam.frequency")}</dt>
          <dd className="text-neutral-900">{frequency}</dd>
          {rule.last_sent_at && (
            <>
              <dt className="text-neutral-500">{t("spam.lastSentAt")}</dt>
              <dd className="text-neutral-900">{formatDateTime(rule.last_sent_at)}</dd>
            </>
          )}
        </dl>

        {/* Templates */}
        <div className="flex flex-wrap gap-1.5">
          {rule.templates.length === 0 ? (
            <span className="text-sm text-neutral-400">{t("spam.noLinkedTemplates")}</span>
          ) : (
            <>
              {rule.templates.slice(0, 2).map((tpl) => (
                <Badge key={tpl.id} title={tpl.text} className="max-w-60">
                  <span className="truncate">{tpl.text}</span>
                </Badge>
              ))}
              {rule.templates.length > 2 && (
                <Badge
                  tone="neutral"
                  title={rule.templates
                    .slice(2)
                    .map((tpl) => tpl.text)
                    .join("\n")}
                >
                  +{rule.templates.length - 2}
                </Badge>
              )}
            </>
          )}
        </div>

        {/* Chats */}
        <div className="border-t border-neutral-200 pt-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-neutral-900"
            >
              {t("spam.linkedChats")} ({chats.length})
              <ChevronDown size={14} className={cn("transition-transform", expanded && "rotate-180")} />
            </button>
            <Button variant="ghost" size="sm" onClick={onAddChats}>
              <Plus size={14} />
              {t("spam.add")}
            </Button>
          </div>

          {expanded && (
            <ul className="mt-2 max-h-56 divide-y divide-neutral-100 overflow-y-auto rounded-lg border border-neutral-200">
              {chats.length === 0 && <li className="p-3 text-sm text-neutral-400">{t("spam.noLinkedChats")}</li>}
              {sortRuleChats(chats).map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm">
                      <a
                        href={wbChatUrl(c.chat_id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate font-mono text-neutral-800 hover:text-accent-700 hover:underline"
                      >
                        {shortChatId(c.chat_id)}
                      </a>
                      <span className="truncate text-neutral-500">{c.client_name || t("spam.buyer")}</span>
                    </div>
                    {c.last_sent_at && (
                      <p className="text-xs text-neutral-400">
                        {t("spam.lastSentAt")} {formatDateTime(c.last_sent_at)}
                      </p>
                    )}
                  </div>
                  <Switch
                    checked={c.is_active}
                    onChange={() => onToggleChat(c.chat_id)}
                    label={displayChatId(c.chat_id)}
                    tone="accent"
                  />
                  <Button
                    icon
                    size="sm"
                    variant="ghost"
                    aria-label={t("common.delete")}
                    onClick={() => onDeleteChat(c.chat_id)}
                    className="hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 border-t border-neutral-200 pt-3">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Edit2 size={14} />
            {t("rules.edit")}
          </Button>
          <Button variant="outline" size="sm" onClick={history ? onHideHistory : onShowHistory}>
            <History size={14} />
            {history ? t("spam.hideLog") : t("spam.log")}
          </Button>
          <Button variant="outline" size="sm" onClick={onCopy}>
            <Copy size={14} />
            {t("spam.copyRule")}
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete} className="ml-auto text-red-600 hover:bg-red-50 hover:text-red-700">
            <Trash2 size={14} />
            {t("common.delete")}
          </Button>
        </div>
      </div>

      {history && (
        <div className="border-t border-neutral-200 bg-neutral-50 px-5 py-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-neutral-600">
            <Clock size={14} />
            {t("spam.sentHistoryTitle")}
          </h4>
          {history.length === 0 ? (
            <p className="py-3 text-sm text-neutral-400">{t("spam.noMessagesSentForRule")}</p>
          ) : (
            <ul className="max-h-56 space-y-1.5 overflow-y-auto">
              {history.map((h) => (
                <li key={h.id} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="text-neutral-800">{h.text}</span>
                  <span className="shrink-0 text-xs text-neutral-400">{formatDateTime(h.sent_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
