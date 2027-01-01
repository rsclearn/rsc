"use client";
import { Badge } from "@/components/ui";
import { ACCESS_STATE_LABELS, type AccessState } from "@/config/billing";

const TONE: Record<AccessState, "success" | "primary" | "warning" | "danger" | "neutral"> = {
  trial: "primary",
  active: "success",
  grace: "warning",
  paused: "danger",
  ended: "neutral",
  none: "neutral",
};

/** A family's plan state (Free trial, Active, Payment failed, Paused, Ended). */
export function AccessBadge({ access, ending }: { access: AccessState; ending?: boolean }) {
  return <Badge tone={ending && access !== "ended" ? "warning" : TONE[access]}>{ending && access !== "ended" ? "Cancelling" : ACCESS_STATE_LABELS[access]}</Badge>;
}

export function PaymentStatusBadge({ status, refunded, amountPence }: { status: string; refunded?: boolean; amountPence?: number }) {
  // The £0 invoice Stripe creates when a free trial starts.
  if (amountPence === 0 && status === "paid") return <Badge tone="primary">Free trial</Badge>;
  if (refunded) return <Badge tone="neutral">Refunded</Badge>;
  return <Badge tone={status === "paid" ? "success" : status === "open" ? "warning" : "neutral"}>{status === "paid" ? "Paid" : status === "open" ? "Unpaid" : status}</Badge>;
}
