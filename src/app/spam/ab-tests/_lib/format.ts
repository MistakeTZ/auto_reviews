import type { AbTestSummary, MetricKey, Variant } from "./types";

type Lang = "ru" | "en";

const locale = (lang: Lang) => (lang === "ru" ? "ru-RU" : "en-US");

/** Fills {name} placeholders. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}

/** forms: "день|дня|дней" for ru, "day|days" for en. */
export function plural(n: number, forms: string, lang: Lang): string {
  const [one, few, many = few] = forms.split("|");
  if (lang !== "ru") return n === 1 ? one : few;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function formatInt(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 0 }).format(value);
}

export function formatMoney(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(locale(lang), {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export function formatRate(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(locale(lang), {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** Relative difference of B against A: "+12,5%" / "−3,1%". */
export function formatDiff(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const text = new Intl.NumberFormat(locale(lang), {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  }).format(value);
  return text.replace("-", "−");
}

export function formatConfidence(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(locale(lang), { style: "percent", maximumFractionDigits: 1 }).format(value);
}

export function formatMetric(key: MetricKey, value: number | null, lang: Lang): string {
  if (key === "ctr" || key === "cart_rate" || key === "order_rate") return formatRate(value, lang);
  if (key === "spend" || key === "cpc") return formatMoney(value, lang);
  return formatInt(value, lang);
}

/** "12 сент." — or with time "12 сент., 14:30". Adds the year when it is not the current one. */
export function formatDate(iso: string | null | undefined, lang: Lang, withTime = false): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(locale(lang), {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
    hour: withTime ? "2-digit" : undefined,
    minute: withTime ? "2-digit" : undefined,
  }).format(date);
}

export function formatTime(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale(lang), { hour: "2-digit", minute: "2-digit" }).format(date);
}

/** "3 ч 20 мин" from seconds. */
export function formatHours(seconds: number, t: (key: string) => string): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} ${t("abTests.minutesShort")}`;
  return rest ? `${hours} ${t("abTests.hoursShort")} ${rest} ${t("abTests.minutesShort")}` : `${hours} ${t("abTests.hoursShort")}`;
}

export function variantLetter(variant: Variant, t: (key: string) => string): string {
  return variant === "a" ? t("abTests.letterA") : t("abTests.letterB");
}

/** Short result text for the list ("Победитель: фото Б", "Не стат. значимый результат"…). */
export function resultText(test: AbTestSummary, t: (key: string) => string): string | null {
  const { verdict } = test;
  if (test.status === "running") {
    // A leader is named only once the difference is reliable: a noisy early lead invites stopping too soon.
    return verdict.kind === "winner" && verdict.winner
      ? fmt(t("abTests.resultLeader"), { v: variantLetter(verdict.winner, t) })
      : t("abTests.resultCollecting");
  }
  if (test.status === "scheduled" || verdict.kind === "no_data") {
    return test.status === "finished" ? t("abTests.resultNoData") : null;
  }
  if (verdict.kind === "winner" && verdict.winner) {
    return fmt(t("abTests.resultWinner"), { v: variantLetter(verdict.winner, t) });
  }
  if (verdict.kind === "no_winner") return t("abTests.resultNoWinner");
  return t("abTests.resultNotSignificant");
}
