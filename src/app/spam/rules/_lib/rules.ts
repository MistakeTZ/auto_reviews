import { SpamRule, SpamRuleChat } from "../../types";

export type FrequencyType = "four_times" | "three_times" | "twice" | "once" | "custom_days";

export type ChatChoice = { chatID: string; clientName: string };

export type RecentChat = { chatID: string; clientName: string; lastMessageText: string };

export type RuleFilters = {
  status: "all" | "active" | "inactive";
  query: string;
  sortBy: "last_sent" | "new" | "old";
};

export type Schedule = {
  frequencyType: FrequencyType;
  sendHoursInput: string;
  intervalDays: number;
  specificHour: number;
};

export const DEFAULT_SCHEDULE: Schedule = {
  frequencyType: "four_times",
  sendHoursInput: "9,13,17,21",
  intervalDays: 1,
  specificHour: 9,
};

export const DEFAULT_HOURS: Partial<Record<FrequencyType, string>> = {
  four_times: "9,13,17,21",
  three_times: "9,15,21",
  twice: "9,21",
};

const parseHour = (value: string) => {
  const hour = parseInt(value);
  return isNaN(hour) ? 9 : hour;
};

export function scheduleFromRule(rule: SpamRule): Schedule {
  if (rule.frequency_type === "days") {
    return {
      ...DEFAULT_SCHEDULE,
      frequencyType: "custom_days",
      intervalDays: rule.interval_days || 1,
      specificHour: parseHour(rule.send_hours.split(",")[0]),
    };
  }
  const hours = rule.send_hours.split(",").map((h) => h.trim());
  const byCount: Record<number, FrequencyType> = { 4: "four_times", 3: "three_times", 2: "twice" };
  if (byCount[hours.length]) {
    return { ...DEFAULT_SCHEDULE, frequencyType: byCount[hours.length], sendHoursInput: rule.send_hours };
  }
  return { ...DEFAULT_SCHEDULE, frequencyType: "once", specificHour: parseHour(hours[0]) };
}

export function scheduleToPayload(schedule: Schedule) {
  const { frequencyType, sendHoursInput, intervalDays, specificHour } = schedule;
  if (frequencyType === "custom_days") {
    return { frequency_type: "days", interval_days: intervalDays, send_hours: String(specificHour) };
  }
  if (frequencyType === "once") {
    return { frequency_type: "hours", interval_days: 1, send_hours: String(specificHour) };
  }
  const hours = sendHoursInput
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean)
    .join(",");
  return { frequency_type: "hours", interval_days: 1, send_hours: hours };
}

export const normalizeChatId = (id: string) => {
  const trimmed = id.trim();
  return trimmed.startsWith("1:") ? trimmed : `1:${trimmed}`;
};

export const displayChatId = (id: string | null | undefined) => (id || "").replace(/^1:/, "");

export const shortChatId = (id: string | null | undefined) => {
  const shown = displayChatId(id);
  return shown.length > 18 ? `${shown.slice(0, 8)}…${shown.slice(-4)}` : shown;
};

export const wbChatUrl = (id: string | null | undefined) =>
  `https://seller.wildberries.ru/chat-with-clients?chatId=${displayChatId(id)}`;

export const chatHasRule = (rules: SpamRule[], chatId: string) =>
  rules.some((r) => r.chat_id === chatId || r.chats?.some((c) => c.chat_id === chatId));

export const matchesChatQuery = (chat: { chatID: string; clientName: string }, query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return chat.chatID.toLowerCase().includes(q) || (chat.clientName || "").toLowerCase().includes(q);
};

const byLastSent = (a: { last_sent_at: string | null }, b: { last_sent_at: string | null }) => {
  if (a.last_sent_at && b.last_sent_at) {
    return new Date(b.last_sent_at).getTime() - new Date(a.last_sent_at).getTime();
  }
  if (a.last_sent_at) return -1;
  if (b.last_sent_at) return 1;
  return 0;
};

/** Active chats first, then most recently messaged. */
export const sortRuleChats = (chats: SpamRuleChat[] | undefined) =>
  [...(chats || [])].sort((a, b) =>
    a.is_active !== b.is_active ? (a.is_active ? -1 : 1) : byLastSent(a, b),
  );

export function filterAndSortRules(rules: SpamRule[], { status, query, sortBy }: RuleFilters) {
  const q = query.trim().toLowerCase();
  return rules
    .filter((rule) => {
      if (status === "active") return rule.is_active !== false;
      if (status === "inactive") return rule.is_active === false;
      return true;
    })
    .filter((rule) => {
      if (!q) return true;
      const matches = (id: string | null, name: string | null) =>
        String(id || "").toLowerCase().includes(q) || String(name || "").toLowerCase().includes(q);
      return matches(rule.chat_id, rule.client_name) || !!rule.chats?.some((c) => matches(c.chat_id, c.client_name));
    })
    .sort((a, b) => {
      if (sortBy === "new") return b.id - a.id;
      if (sortBy === "old") return a.id - b.id;
      return byLastSent(a, b) || b.id - a.id;
    });
}
