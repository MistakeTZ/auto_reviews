import { TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

/** Short explanation of the mechanics, shown under the list. */
export function HowItWorks({ t }: { t: (key: string) => string }) {
  const steps = [t("abTests.how1"), t("abTests.how2"), t("abTests.how3"), t("abTests.how4")];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("abTests.howTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className="grid gap-3 text-sm text-neutral-600 md:grid-cols-2">
          {steps.map((text, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-50 text-xs font-semibold text-accent-700">
                {i + 1}
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
          {t("abTests.howWarning")}
        </p>
      </CardContent>
    </Card>
  );
}
