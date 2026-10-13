import { Image as ImageIcon, Pencil, Star, Video } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ReplyBox } from "@/components/inbox/ReplyBox";
import { formatDateTime } from "@/lib/formatDateTime";
import { normalizeStatus, ProductMeta, Review, STATUS_META } from "../_lib/reviews";

type ReviewCardProps = {
  review: Review;
  product?: ProductMeta;
  reply: string;
  editing: boolean;
  sending: boolean;
  generating: boolean;
  onReplyChange: (text: string) => void;
  onSend: () => void;
  onGenerate: () => void;
  onEdit: () => void;
  onCancelEdit: () => void;
  t: (key: string) => string;
};

export function ReviewCard({
  review,
  product,
  reply,
  editing,
  sending,
  generating,
  onReplyChange,
  onSend,
  onGenerate,
  onEdit,
  onCancelEdit,
  t,
}: ReviewCardProps) {
  const status = normalizeStatus(review.status, review.autoAnswerText);
  const editable = review.editable !== false;
  const productName = product?.name || review.productName || `WB #${review.nmId}`;
  const hasComment = review.text || review.pros || review.cons;
  const showReplyBox = (normalizeStatus(review.status) !== "auto" && !review.autoAnswerText) || editing;

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        {product?.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- WB CDN images, sizes unknown
          <img
            src={product.photo}
            alt=""
            className="h-16 w-12 shrink-0 rounded-md border border-neutral-200 object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-semibold leading-snug text-neutral-900">
              {review.userName && <span>{review.userName} · </span>}
              <span className="font-normal text-neutral-600">{productName}</span>
            </h3>
            <Badge tone={STATUS_META[status].tone} className="shrink-0">
              {t(STATUS_META[status].label)}
            </Badge>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-500">
            <span className="inline-flex items-center gap-1 font-medium text-neutral-800" aria-label={`${review.rating} / 5`}>
              <Star size={14} className="fill-amber-400 text-amber-400" />
              {review.rating}
            </span>
            {review.photosCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <ImageIcon size={14} />
                {review.photosCount}
              </span>
            )}
            {review.hasVideo && (
              <span className="inline-flex items-center gap-1">
                <Video size={14} />1
              </span>
            )}
            <span>{formatDateTime(review.date)}</span>
            {review.isEditedFeedback && <Badge tone="warning">{t("reviews.editedFeedback")}</Badge>}
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-1 text-base leading-relaxed text-neutral-800">
        {!hasComment ? (
          <p className="text-neutral-400">{t("reviews.noComment")}</p>
        ) : (
          <>
            {review.text && <p>{review.text}</p>}
            {review.pros && (
              <p>
                <span className="text-neutral-500">{t("reviews.prosLabel")}</span> {review.pros}
              </p>
            )}
            {review.cons && (
              <p>
                <span className="text-neutral-500">{t("reviews.consLabel")}</span> {review.cons}
              </p>
            )}
          </>
        )}
      </div>

      {review.autoAnswerText && !editing && (
        <div className="mt-4 border-l-2 border-brand-300 pl-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-neutral-500">{t("reviews.automatedResponse")}</p>
            {editable && (
              <Button icon size="sm" variant="ghost" aria-label={t("rules.edit")} onClick={onEdit}>
                <Pencil size={14} />
              </Button>
            )}
          </div>
          <p className="text-base leading-relaxed text-neutral-800">{review.autoAnswerText}</p>
        </div>
      )}

      {showReplyBox && (
        <div className="mt-4">
          <ReplyBox
            value={reply}
            onChange={onReplyChange}
            onSend={onSend}
            onGenerate={onGenerate}
            onCancel={editing ? onCancelEdit : undefined}
            sending={sending}
            generating={generating}
            disabled={!editable}
            placeholder={editable ? t("reviews.typeReply") : t("reviews.replyUnavailable")}
            labels={{ send: t("reviews.sendReply"), generate: t("reviews.generateReply"), cancel: t("common.cancel") }}
          />
        </div>
      )}
    </Card>
  );
}
