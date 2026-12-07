"use client";

import { MailCheck, MailQuestion, MailX, Mail } from "lucide-react";
import type { EmailFinding } from "@/lib/types";
import { Badge } from "./ui";

export function EmailBadge({ finding, compact = false }: { finding?: EmailFinding | null; compact?: boolean }) {
  if (!finding || finding.status === "unchecked") {
    return (
      <Badge tone="neutral" title="Not checked yet: pattern guess only">
        <Mail size={12} /> {compact ? "guess" : "Unchecked"}
      </Badge>
    );
  }
  if (finding.status === "verified")
    return (
      <Badge tone="moss" title={finding.evidence.join("\n")}>
        <MailCheck size={12} /> {compact ? "verified" : `Verified · ${Math.round(finding.confidence * 100)}%`}
      </Badge>
    );
  if (finding.status === "likely")
    return (
      <Badge tone="amber" title={finding.evidence.join("\n")}>
        <MailQuestion size={12} /> {compact ? "likely" : `Likely · ${Math.round(finding.confidence * 100)}%`}
      </Badge>
    );
  return (
    <Badge tone="rose" title={finding.evidence.join("\n")}>
      <MailX size={12} /> {compact ? "not found" : "Not found"}
    </Badge>
  );
}
