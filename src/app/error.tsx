"use client";

import { useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <EmptyState
        icon={<AlertCircle size={32} />}
        title={t("common.error")}
        description={t("common.errorHint")}
        action={<Button onClick={() => unstable_retry()}>{t("common.retry")}</Button>}
      />
    </div>
  );
}
