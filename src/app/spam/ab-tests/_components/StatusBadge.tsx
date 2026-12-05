import { Loader2 } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import type { AbTestSummary } from "../_lib/types";

type StatusFields = Pick<AbTestSummary, "status" | "stopping" | "starting">;

export function statusInfo(test: StatusFields): { key: string; tone: BadgeTone; busy: boolean } {
  if (test.stopping) return { key: "abTests.statusStopping", tone: "warning", busy: true };
  switch (test.status) {
    case "scheduled":
      return test.starting
        ? { key: "abTests.statusStarting", tone: "accent", busy: true }
        : { key: "abTests.statusScheduled", tone: "neutral", busy: false };
    case "running":
      return { key: "abTests.statusRunning", tone: "accent", busy: false };
    case "finished":
      return { key: "abTests.statusFinished", tone: "success", busy: false };
    case "stopped":
      return { key: "abTests.statusStopped", tone: "neutral", busy: false };
    default:
      return { key: "abTests.statusError", tone: "danger", busy: false };
  }
}

export function StatusBadge({ test, t }: { test: StatusFields; t: (key: string) => string }) {
  const info = statusInfo(test);
  return (
    <Badge tone={info.tone}>
      {info.busy && <Loader2 size={12} className="animate-spin" aria-hidden />}
      {t(info.key)}
    </Badge>
  );
}
