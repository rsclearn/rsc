"use client";
/**
 * Messages at the top of every parent page: payment failed, learning paused, trial ending, plan
 * ending, card expiring, a new price waiting for approval, or "choose a plan".
 */
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Info, OctagonAlert } from "lucide-react";
import { Button } from "@/components/ui";
import { parentBillingService } from "@/services/parent/billing/billing.service";
import type { BillingBannerDto } from "@/services/parent/billing/billing.types";
import { showFormError } from "@/lib/form-errors";
import { cn } from "@/lib/utils";

const TONE = {
  danger: { cls: "border-danger bg-danger-soft", icon: OctagonAlert, iconCls: "text-danger" },
  warning: { cls: "border-amber bg-amber-soft", icon: AlertTriangle, iconCls: "text-amber-text" },
  info: { cls: "border-primary bg-primary-soft", icon: Info, iconCls: "text-primary" },
} as const;

/** Tell the banners to refresh (after adding a child, changing or cancelling a plan…). */
export const BILLING_CHANGED_EVENT = "rsc:billing-changed";
export const notifyBillingChanged = () => window.dispatchEvent(new Event(BILLING_CHANGED_EVENT));

/** Open Stripe's secure page for cards (used by banners and the billing page). */
export function usePortal() {
  const [busy, setBusy] = React.useState(false);
  const open = React.useCallback(async () => {
    setBusy(true);
    try {
      window.location.assign(await parentBillingService.portal());
    } catch (e) {
      showFormError(e);
      setBusy(false);
    }
  }, []);
  return { open, busy };
}

export function BillingBanners() {
  const pathname = usePathname();
  const [banners, setBanners] = React.useState<BillingBannerDto[]>([]);
  const portal = usePortal();

  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    const onChange = () => setTick((t) => t + 1);
    window.addEventListener(BILLING_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(BILLING_CHANGED_EVENT, onChange);
  }, []);
  React.useEffect(() => {
    let alive = true;
    parentBillingService
      .banners()
      .then((b) => alive && setBanners(b))
      .catch(() => alive && setBanners([]));
    return () => {
      alive = false;
    };
  }, [pathname, tick]);

  // The plan page already says "choose a plan".
  const shown = banners.filter((b) => !(b.id === "no_plan" && pathname.startsWith("/parent/plan")));
  if (!shown.length) return null;

  return (
    <section aria-label="Plan and payment messages" className="mb-8 flex flex-col gap-2">
      {shown.map((b) => {
        const t = TONE[b.tone];
        const Icon = t.icon;
        return (
          <div key={b.id} role={b.tone === "danger" ? "alert" : undefined} className={cn("flex flex-col gap-3 rounded-[var(--radius-staff)] border-l-4 px-4 py-3 sm:flex-row sm:items-center", t.cls)}>
            <Icon className={cn("size-5 shrink-0", t.iconCls)} aria-hidden />
            <p className="flex-1 text-[15px] font-medium text-ink">{b.text}</p>
            {b.action?.portal ? (
              <Button size="sm" variant={b.tone === "danger" ? "danger" : "outline"} onClick={portal.open} loading={portal.busy}>
                {b.action.label}
              </Button>
            ) : b.action?.href ? (
              <Link href={b.action.href} className="text-sm font-semibold text-primary hover:underline">
                {b.action.label} →
              </Link>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
