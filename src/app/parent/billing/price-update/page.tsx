"use client";
/**
 * A plan's price changed. The family keeps paying their current price until they approve the new one
 * here; after approving, the new price applies from their next payment.
 */
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { Button, EmptyState, ErrorState, PageHeader, PageSkeleton } from "@/components/ui";
import { Breadcrumbs } from "@/components/content/common";
import { formatPence } from "@/config/billing";
import { parentBillingService } from "@/services/parent/billing/billing.service";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";
import { formatDate } from "@/lib/utils";

export default function PriceUpdatePage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(parentBillingService.get);
  const [busy, setBusy] = React.useState(false);

  if (loading) return <PageSkeleton rows={4} />;
  if (error || !data) return <ErrorState error={error ?? "Could not load your plan"} onRetry={reload} />;
  const sub = data.subscription;
  const update = sub?.priceUpdate;

  const approve = async () => {
    setBusy(true);
    try {
      await parentBillingService.approvePrice();
      toast.success("New price approved. It applies from your next payment.");
      router.push("/parent/billing");
    } catch (e) {
      showFormError(e);
      setBusy(false);
    }
  };

  return (
    <>
      <Breadcrumbs items={[{ href: "/parent/billing", label: "Subscription & Billing" }, { label: "New price" }]} />
      <PageHeader title="Review the new price" />
      {!sub || !update ? (
        <EmptyState
          title="Nothing to review"
          body="You're already on the latest price."
          action={
            <Link href="/parent/billing">
              <Button variant="outline">Back to billing</Button>
            </Link>
          }
        />
      ) : (
        <section aria-labelledby="compare-h" className="max-w-2xl">
          <h2 id="compare-h" className="sr-only">
            Price comparison
          </h2>
          <p className="text-lg text-ink">
            The {sub.planName} ({update.interval === "month" ? "monthly" : "yearly"}) price has changed. You keep paying your current price until you approve the new one.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-6 rounded-[1.5rem] bg-white p-6 ring-1 ring-line">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate">You pay now</p>
              <p className="font-display text-4xl font-extrabold text-ink tabular">{formatPence(update.fromPence)}</p>
            </div>
            <ArrowRight className="size-7 text-slate" aria-hidden />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate">New price</p>
              <p className="font-display text-4xl font-extrabold text-primary tabular">{formatPence(update.toPence)}</p>
            </div>
            <p className="w-full text-sm text-slate">
              per {update.interval}. If you approve, the new price applies from your next payment{sub.currentPeriodEnd ? ` on ${formatDate(sub.currentPeriodEnd)}` : ""}. Nothing is charged today.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={approve} loading={busy}>
              Approve new price
            </Button>
            <Link href="/parent/billing">
              <Button variant="ghost">Not now</Button>
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
