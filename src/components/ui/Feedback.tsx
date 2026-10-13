"use client";

/*
  App-wide toasts and confirmation dialogs — replaces window.alert/confirm.

    toast.success(t("common.saved"));
    toast.error(err.message);
    if (!(await confirmDialog({ title: t("common.deleteConfirmTitle"), danger: true }))) return;

  <FeedbackHost /> is mounted once in AppShell.
*/

import { useEffect } from "react";
import { create } from "zustand";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; tone: ToastTone; message: string };

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

type FeedbackState = {
  toasts: ToastItem[];
  confirm: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;
  push: (tone: ToastTone, message: string) => void;
  dismiss: (id: number) => void;
};

let nextId = 1;

const useFeedback = create<FeedbackState>((set) => ({
  toasts: [],
  confirm: null,
  push: (tone, message) =>
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id: nextId++, tone, message }] })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (message: string) => useFeedback.getState().push("success", message),
  error: (message: string) => useFeedback.getState().push("error", message),
  info: (message: string) => useFeedback.getState().push("info", message),
};

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    useFeedback.setState({ confirm: { ...options, resolve } });
  });
}

const toneIcon = {
  success: <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />,
  error: <AlertCircle size={18} className="text-red-600 shrink-0" />,
  info: <Info size={18} className="text-brand-500 shrink-0" />,
};

function ToastView({ item }: { item: ToastItem }) {
  const dismiss = useFeedback((s) => s.dismiss);
  const { t } = useTranslation();

  useEffect(() => {
    const timer = setTimeout(() => dismiss(item.id), item.tone === "error" ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [item, dismiss]);

  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      className="pointer-events-auto flex items-start gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 shadow-lg animate-fade-in"
    >
      {toneIcon[item.tone]}
      <p className="flex-1 text-sm text-neutral-800">{item.message}</p>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label={t("common.close")}
        className="text-neutral-400 hover:text-neutral-700"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export function FeedbackHost() {
  const toasts = useFeedback((s) => s.toasts);
  const pending = useFeedback((s) => s.confirm);
  const { t } = useTranslation();

  const settle = (ok: boolean) => {
    pending?.resolve(ok);
    useFeedback.setState({ confirm: null });
  };

  return (
    <>
      <div
        className={cn(
          "pointer-events-none fixed z-[60] flex flex-col gap-2",
          "inset-x-4 bottom-4 sm:inset-x-auto sm:right-4 sm:w-96",
        )}
      >
        {toasts.map((item) => (
          <ToastView key={item.id} item={item} />
        ))}
      </div>

      <Modal
        open={!!pending}
        onClose={() => settle(false)}
        title={pending?.title}
        closeLabel={t("common.close")}
        footer={
          <>
            <Button variant="outline" onClick={() => settle(false)}>
              {pending?.cancelLabel ?? t("common.cancel")}
            </Button>
            <Button variant={pending?.danger ? "danger" : "primary"} onClick={() => settle(true)}>
              {pending?.confirmLabel ?? (pending?.danger ? t("common.delete") : t("common.confirm"))}
            </Button>
          </>
        }
      >
        <p className="text-sm text-neutral-600">
          {pending?.description ?? (pending?.danger ? t("common.deleteConfirmText") : null)}
        </p>
      </Modal>
    </>
  );
}
