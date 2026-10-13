import { Pencil } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ReplyBox } from "@/components/inbox/ReplyBox";
import { formatDateTime } from "@/lib/formatDateTime";
import { cn } from "@/lib/cn";
import { QuestionItem, ReplyState } from "../_lib/questions";

type QuestionCardProps = {
  question: QuestionItem;
  productName: string;
  reply: string;
  replyState: ReplyState;
  editing: boolean;
  sending: boolean;
  generating: boolean;
  onReplyChange: (text: string) => void;
  onReplyStateChange: (state: ReplyState) => void;
  onSend: () => void;
  onGenerate: () => void;
  onEdit: () => void;
  onCancelEdit: () => void;
  t: (key: string) => string;
};

export function QuestionCard({
  question,
  productName,
  reply,
  replyState,
  editing,
  sending,
  generating,
  onReplyChange,
  onReplyStateChange,
  onSend,
  onGenerate,
  onEdit,
  onCancelEdit,
  t,
}: QuestionCardProps) {
  const hasAnswer = Boolean((question.answer_text || "").trim());
  const hasProposed = Boolean((question.proposed_answer_text || "").trim());
  const showReply = !hasAnswer || editing || hasProposed;

  const option = (value: ReplyState, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={replyState === value}
      onClick={() => onReplyStateChange(value)}
      className={cn(
        "flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        replyState === value ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800",
      )}
    >
      {label}
    </button>
  );

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold leading-snug text-neutral-900">
            {question.user_name && <span>{question.user_name} · </span>}
            <span className="font-normal text-neutral-600">{productName || "—"}</span>
          </h3>
          <p className="mt-1 text-sm text-neutral-500">{question.date ? formatDateTime(question.date) : "—"}</p>
        </div>
        <Badge tone={question.is_answered ? "success" : "warning"} className="shrink-0">
          {question.is_answered ? t("questions.answered") : t("questions.unanswered")}
        </Badge>
      </div>

      <p className="mt-4 text-base leading-relaxed text-neutral-800">{question.text || "—"}</p>

      {hasAnswer && !editing && (
        <div className="mt-4 border-l-2 border-brand-300 pl-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-neutral-500">
              {question.state === "wbRu" ? t("questions.answerLabelGlobal") : t("questions.answerLabelPrivate")}
            </p>
            {question.editable !== false && (
              <Button icon size="sm" variant="ghost" aria-label={t("rules.edit")} onClick={onEdit}>
                <Pencil size={14} />
              </Button>
            )}
          </div>
          <p className="text-base leading-relaxed text-neutral-800">{question.answer_text}</p>
        </div>
      )}

      {hasProposed && !hasAnswer && !editing && (
        <div className="mt-4 border-l-2 border-amber-300 pl-4">
          <p className="text-xs font-medium text-neutral-500">{t("questions.proposedAnswerLabel")}</p>
          <p className="text-base leading-relaxed text-neutral-800">{question.proposed_answer_text}</p>
        </div>
      )}

      {showReply && (
        <div className="mt-4 space-y-3 border-t border-neutral-200 pt-4">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-neutral-800">{t("questions.replyStateLabel")}</p>
            <div role="radiogroup" className="flex max-w-md rounded-lg bg-neutral-100 p-0.5">
              {option("none", t("questions.replyStatePrivate"))}
              {option("wbRu", t("questions.replyStateGlobal"))}
            </div>
          </div>
          <ReplyBox
            value={reply}
            onChange={onReplyChange}
            onSend={onSend}
            onGenerate={onGenerate}
            onCancel={editing ? onCancelEdit : undefined}
            sending={sending}
            generating={generating}
            placeholder={t("questions.typeReply")}
            labels={{ send: t("questions.sendReply"), generate: t("questions.generateReply"), cancel: t("common.cancel") }}
          />
        </div>
      )}
    </Card>
  );
}
