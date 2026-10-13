"use client";

import { useCallback, useLayoutEffect, useRef } from "react";
import { SendHorizontal, WandSparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { fieldClasses } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

type ReplyBoxProps = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onGenerate: () => void;
  onCancel?: () => void;
  sending: boolean;
  generating: boolean;
  disabled?: boolean;
  placeholder: string;
  labels: { send: string; generate: string; cancel: string };
};

const MAX_HEIGHT = 240;

/** Auto-growing reply field with "draft with AI", send and (optional) cancel actions. */
export function ReplyBox({
  value,
  onChange,
  onSend,
  onGenerate,
  onCancel,
  sending,
  generating,
  disabled = false,
  placeholder,
  labels,
}: ReplyBoxProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const resize = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
    el.style.overflowY = el.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, []);

  useLayoutEffect(resize, [value, resize]);

  const busy = sending || generating;

  return (
    <div className="space-y-2">
      <textarea
        ref={ref}
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && value.trim() && !busy) onSend();
        }}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={placeholder}
        className={cn(fieldClasses, "min-h-24 resize-none py-2 leading-relaxed")}
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy} className="mr-auto">
            <X size={14} />
            {labels.cancel}
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={onGenerate} disabled={disabled || busy} loading={generating}>
          {!generating && <WandSparkles size={14} />}
          {labels.generate}
        </Button>
        <Button size="sm" onClick={onSend} disabled={disabled || busy || !value.trim()} loading={sending}>
          {!sending && <SendHorizontal size={14} />}
          {labels.send}
        </Button>
      </div>
    </div>
  );
}
