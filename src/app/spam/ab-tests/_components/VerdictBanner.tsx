import { CircleAlert, CircleCheck, Info, Loader2, Scale } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmt, formatConfidence, formatDate, formatDiff, variantLetter } from "../_lib/format";
import type { AbTestSummary, Variant } from "../_lib/types";

type Lang = "ru" | "en";
type Tone = "info" | "success" | "warning" | "danger" | "busy";

const tones: Record<Tone, string> = {
  info: "bg-neutral-50 text-neutral-700",
  busy: "bg-accent-50 text-accent-800",
  success: "bg-emerald-50 text-emerald-800",
  warning: "bg-amber-50 text-amber-800",
  danger: "bg-red-50 text-red-700",
};

function Notice({ tone, title, text }: { tone: Tone; title?: string; text?: string | null }) {
  const Icon = tone === "busy" ? Loader2 : tone === "success" ? CircleCheck : tone === "danger" ? CircleAlert : tone === "warning" ? Scale : Info;
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl px-5 py-4", tones[tone])}>
      <Icon size={20} className={cn("mt-0.5 shrink-0", tone === "busy" && "animate-spin")} aria-hidden />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {text && <p className="text-sm">{text}</p>}
      </div>
    </div>
  );
}

/** What is happening with the test now, and the result in the words WB uses. */
export function VerdictBanner({ test, t, language }: { test: AbTestSummary; t: (key: string) => string; language: Lang }) {
  const notices: React.ReactNode[] = [];
  const v = (variant: "a" | "b") => variantLetter(variant, t);

  if (test.stopping) {
    notices.push(<Notice key="stopping" tone="busy" text={t("abTests.stoppingNote")} />);
  } else if (test.status === "scheduled") {
    notices.push(
      test.starting ? (
        <Notice key="starting" tone="busy" text={t("abTests.startingNote")} />
      ) : (
        <Notice key="scheduled" tone="info" text={fmt(t("abTests.startsAt"), { date: formatDate(test.start_at, language, true) })} />
      ),
    );
  }
  if (test.status === "error" && test.error) {
    notices.push(<Notice key="error" tone="danger" title={t("abTests.errorTitle")} text={test.error} />);
  } else if (test.status === "stopped" && test.error) {
    notices.push(<Notice key="stopped" tone="warning" text={test.error} />);
  }
  if (test.pending_photo) {
    const letter = v(test.pending_photo);
    notices.push(
      test.photo_error ? (
        <Notice key="pending" tone="warning" text={fmt(t("abTests.pendingError"), { v: letter, error: test.photo_error })} />
      ) : (
        <Notice key="pending" tone="busy" text={fmt(t("abTests.pendingNote"), { v: letter })} />
      ),
    );
  }

  const { verdict } = test;
  if (test.status === "running") {
    if (verdict.kind === "no_data") {
      notices.push(<Notice key="v" tone="info" title={t("abTests.verdictNoDataTitle")} text={t("abTests.verdictNoDataText")} />);
    } else {
      // CTR of the CTR leader relative to the other photo; ctr_diff is always B against A.
      const ctrLead = (leader: Variant) => ({
        v: v(leader),
        diff: formatDiff(
          leader === "b" ? verdict.ctr_diff : verdict.ctr_diff === null ? null : -verdict.ctr_diff / (1 + verdict.ctr_diff),
          language,
        ),
        conf: formatConfidence(verdict.ctr_confidence, language),
      });
      let text: string;
      if (verdict.kind === "winner" && verdict.winner) {
        text =
          verdict.leader === verdict.winner && verdict.ctr_confidence !== null
            ? fmt(t("abTests.verdictInterimLeader"), ctrLead(verdict.winner))
            : fmt(t("abTests.verdictInterimWinner"), { v: v(verdict.winner) });
      } else if (verdict.kind === "no_winner") {
        text = t("abTests.verdictInterimMixed");
      } else if (verdict.leader && verdict.ctr_confidence !== null) {
        text = fmt(t("abTests.verdictInterimNoise"), ctrLead(verdict.leader));
      } else {
        text = t("abTests.verdictInterimEven");
      }
      notices.push(<Notice key="v" tone="info" title={t("abTests.verdictInterimTitle")} text={text} />);
    }
  } else if (test.started_at) {
    if (verdict.kind === "winner" && verdict.winner) {
      notices.push(
        <Notice
          key="v"
          tone="success"
          title={fmt(t("abTests.verdictWinnerTitle"), { v: v(verdict.winner) })}
          text={fmt(t("abTests.verdictWinnerText"), { v: v(verdict.winner) })}
        />,
      );
    } else if (verdict.kind === "no_winner") {
      notices.push(<Notice key="v" tone="warning" title={t("abTests.verdictNoWinnerTitle")} text={t("abTests.verdictNoWinnerText")} />);
    } else if (verdict.kind === "not_significant") {
      notices.push(
        <Notice key="v" tone="info" title={t("abTests.verdictNotSignificantTitle")} text={t("abTests.verdictNotSignificantText")} />,
      );
    } else {
      notices.push(<Notice key="v" tone="info" title={t("abTests.verdictNoDataTitle")} text={t("abTests.resultNoData")} />);
    }
  }

  if (notices.length === 0) return null;
  return <div className="space-y-3">{notices}</div>;
}
