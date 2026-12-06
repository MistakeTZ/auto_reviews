"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CircleCheck, TriangleAlert } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { PageSkeleton } from "@/components/ui/States";
import { toast } from "@/components/ui/Feedback";
import SubscriptionGuard from "@/components/layout/SubscriptionGuard";
import { abFetch, errorText, useAbBase } from "../_lib/api";
import { durationValid, emptyDraft, startIso, type Draft } from "../_lib/draft";
import { pickedCampaigns, toPayload, type Selection } from "../_lib/campaigns";
import type { PreparedPhoto } from "../_lib/image";
import type { AbAccess, AbTestDetails, ProductCard, ProductDetails } from "../_lib/types";
import { AccessCard } from "../_components/AccessCard";
import { CampaignsInfo } from "../_components/CampaignsInfo";
import { PhotoDrop } from "../_components/PhotoDrop";
import { PhotoThumb } from "../_components/PhotoThumb";
import { ProductPicker } from "../_components/ProductPicker";
import { TestSettingsFields } from "../_components/TestSettingsFields";

function NewAbTest() {
  const { jwtToken } = useAppStore();
  const { t, language } = useTranslation();
  const router = useRouter();
  const base = useAbBase();
  const nmParam = useSearchParams().get("nm");

  const [access, setAccess] = useState<AbAccess | null>(null);
  const [product, setProduct] = useState<ProductCard | null>(null);
  const [details, setDetails] = useState<ProductDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [campaigns, setCampaigns] = useState<Selection>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const detailsRequest = useRef(0);

  const patch = (changes: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...changes }));

  const loadDetails = useCallback(
    async (nmId: number) => {
      const request = ++detailsRequest.current;
      setDetailsLoading(true);
      try {
        const data = await abFetch<ProductDetails>(jwtToken, `/products/${nmId}`);
        if (request !== detailsRequest.current) return;
        setDetails(data);
        setProduct(data.card);
        setCampaigns(null);
      } catch (e) {
        if (request === detailsRequest.current) toast.error(errorText(e, t));
      } finally {
        if (request === detailsRequest.current) setDetailsLoading(false);
      }
    },
    [jwtToken, t],
  );

  const selectProduct = (card: ProductCard | null) => {
    setProduct(card);
    setDetails(null);
    setCampaigns(null);
    setFormError("");
    if (card) loadDetails(card.nm_id);
    else detailsRequest.current++;
  };

  // Free the preview of the previous photo (and of the last one on leaving the page).
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.previewUrl);
  }, [photo]);

  useEffect(() => {
    if (!jwtToken) return;
    abFetch<AbAccess>(jwtToken, "/access")
      .then(setAccess)
      .catch(() => setAccess(null));
  }, [jwtToken]);

  // "Создать похожий тест" opens this page with ?nm= of the product.
  useEffect(() => {
    const nm = Number(nmParam);
    if (!jwtToken || !Number.isInteger(nm) || nm <= 0) return;
    const timer = setTimeout(() => loadDetails(nm), 0);
    return () => clearTimeout(timer);
  }, [jwtToken, nmParam, loadDetails]);

  const blockers = [
    access && !access.ready ? t("abTests.needAccess") : null,
    !product ? t("abTests.needProduct") : null,
    details?.blocked ?? null,
    product && !product.photo ? t("abTests.productNoPhoto") : null,
    campaigns !== null && campaigns.length === 0 ? t("abTests.campaignsPickNone") : null,
    !photo ? t("abTests.needPhoto") : null,
  ].filter((x): x is string => !!x);

  const submit = async () => {
    setFormError("");
    if (blockers.length > 0 || !product || !photo) {
      setFormError(blockers[0] ?? t("common.error"));
      return;
    }
    const start = startIso(draft);
    if (start === null) {
      setFormError(t("abTests.startAtInvalid"));
      return;
    }
    if (!durationValid(draft.duration)) {
      setFormError(t("abTests.durationInvalid"));
      return;
    }
    const form = new FormData();
    form.set("nm_id", String(product.nm_id));
    form.set("name", draft.name.trim());
    form.set("note", draft.note.trim());
    form.set("duration_days", String(draft.duration));
    form.set("rotation_minutes", String(draft.rotation));
    form.set("max_views", String(Math.max(0, Math.round(Number(draft.maxViews) || 0))));
    form.set("apply_winner", String(draft.applyWinner));
    form.set("start_at", start);
    form.set("photo_b", photo.upload, photo.uploadName);
    if (photo.thumb) form.set("photo_b_thumb", photo.thumb, "thumb.jpg");
    // Nothing sent = every campaign with the product at the start.
    if (campaigns !== null && details) form.set("campaigns", JSON.stringify(toPayload(campaigns, details.campaigns)));

    setSubmitting(true);
    try {
      const created = await abFetch<AbTestDetails>(jwtToken, "/", { method: "POST", body: form });
      toast.success(t("abTests.toastCreated"));
      router.push(`${base}/${created.id}`);
    } catch (e) {
      setFormError(errorText(e, t));
      setSubmitting(false);
    }
  };

  const hasActiveCampaign = !!details && pickedCampaigns(campaigns, details.campaigns).some((c) => c.active);
  const checklist = [
    { text: t("abTests.check1"), ok: true },
    { text: t("abTests.check2"), ok: !details || details.campaigns_error ? true : hasActiveCampaign },
    { text: t("abTests.check3"), ok: true },
    { text: t("abTests.check4"), ok: true },
  ];

  return (
    <div className="pt-24 px-4 pb-8 md:p-8 w-full max-w-6xl mx-auto space-y-6">
      <Link href={base} className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-800">
        <ArrowLeft size={16} aria-hidden />
        {t("abTests.back")}
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">{t("abTests.newTitle")}</h1>
        <Button variant="accent" loading={submitting} onClick={submit}>
          {draft.startMode === "now" ? t("abTests.submitNow") : t("abTests.submitLater")}
        </Button>
      </div>
      {formError && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</p>}

      {access && !access.ready && <AccessCard access={access} jwt={jwtToken} t={t} onChange={setAccess} />}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardContent className="space-y-5">
            <Field label={t("abTests.nameLabel")} htmlFor="ab-name">
              <Input
                id="ab-name"
                value={draft.name}
                maxLength={120}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder={t("abTests.namePlaceholder")}
              />
            </Field>
            <div className="space-y-2">
              <p className="text-sm font-medium text-neutral-800">{t("abTests.productLabel")}</p>
              <ProductPicker jwt={jwtToken} t={t} selected={product} onSelect={selectProduct} disabled={!!access && !access.ready} />
              {details?.blocked && <p className="text-sm text-red-600">{details.blocked}</p>}
              <CampaignsInfo
                campaigns={details?.campaigns ?? null}
                error={details?.campaigns_error ?? null}
                loading={detailsLoading}
                selection={campaigns}
                onChange={setCampaigns}
                t={t}
              />
            </div>
            <TestSettingsFields draft={draft} onChange={patch} t={t} />
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:self-start">
          <div className="space-y-2">
            <p className="text-sm font-medium text-neutral-800">{t("abTests.variantA")}</p>
            <PhotoThumb size="fill" src={product?.photo?.medium} alt={t("abTests.photoA")} />
            <p className="text-xs text-neutral-500">{product ? t("abTests.variantAHint") : t("abTests.variantAEmpty")}</p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-neutral-800">{t("abTests.variantB")}</p>
            <PhotoDrop t={t} language={language} photo={photo} onChange={setPhoto} />
          </div>
        </div>
      </div>

      <Card>
        <CardContent>
          <p className="mb-3 text-base font-semibold text-neutral-900">{t("abTests.checklistTitle")}</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {checklist.map((item) => (
              <li key={item.text} className="flex items-start gap-2 rounded-lg border border-neutral-200 px-3 py-3 text-sm text-neutral-700">
                {item.ok ? (
                  <CircleCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
                )}
                {item.text}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export default function NewAbTestPage() {
  return (
    <SubscriptionGuard>
      <Suspense fallback={<PageSkeleton />}>
        <NewAbTest />
      </Suspense>
    </SubscriptionGuard>
  );
}
