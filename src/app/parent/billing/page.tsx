"use client";
/**
 * Subscription & Billing: the family's plan, who it covers, next payment, card, invoices, and the
 * actions (change plan, cancel or resume, update card in Stripe's secure page).
 */
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CreditCard, ExternalLink, RefreshCw } from "lucide-react";
import { Avatar } from "@/components/brand";
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { notifyBillingChanged, usePortal } from "@/components/parent/billing-banners";
import { ACCESS_STATE_LABELS, formatPence, INTERVAL_LABELS, type AccessState } from "@/config/billing";
import { parentBillingService } from "@/services/parent/billing/billing.service";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";
import { formatDate } from "@/lib/utils";

const STATE_TONE: Record<AccessState, "success" | "primary" | "warning" | "danger" | "neutral"> = {
  trial: "primary",
  active: "success",
  grace: "warning",
  paused: "danger",
  ended: "neutral",
  none: "neutral",
};

export default function BillingPage() {
  return (
    <React.Suspense fallback={<PageSkeleton rows={6} />}>
      <BillingInner />
    </React.Suspense>
  );
}

function BillingInner() {
  const router = useRouter();
  const params = useSearchParams();
  const justPaid = params.get("checkout") === "success";
  const { data, error, loading, reload } = useApiData(parentBillingService.get);
  const portal = usePortal();
  const [confirmCancel, setConfirmCancel] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  // Back from Stripe Checkout: the plan is switched on by Stripe's confirmation, which can take a few
  // seconds. Check again a few times, then tidy the address bar.
  const [timedOut, setTimedOut] = React.useState(false);
  React.useEffect(() => {
    if (!justPaid) return;
    toast.success("Thank you! Your plan is being set up.");
    let tries = 0;
    const t = window.setInterval(() => {
      tries++;
      reload();
      if (tries >= 5) {
        window.clearInterval(t);
        setTimedOut(true);
      }
    }, 2500);
    return () => window.clearInterval(t);
  }, [justPaid, reload]);
  const sub = data?.subscription && data.subscription.access !== "none" ? data.subscription : null;
  const waiting = justPaid && !sub && !timedOut;
  React.useEffect(() => {
    if (justPaid && (sub || timedOut)) router.replace("/parent/billing");
  }, [justPaid, sub, timedOut, router]);

  if (loading) return <PageSkeleton rows={6} />;
  if (error || !data) return <ErrorState error={error ?? "Could not load your billing details"} onRetry={reload} />;

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      setConfirmCancel(false);
      reload();
      notifyBillingChanged();
    } catch (e) {
      showFormError(e);
    } finally {
      setBusy(false);
    }
  };

  const covered = data.children.filter((c) => c.onPlan);
  const live = sub && sub.access !== "ended";

  return (
    <>
      <PageHeader title="Subscription & Billing" description="Your plan, your card and your invoices." />

      {!sub ? (
        waiting ? (
          <p className="flex items-center gap-2 py-10 text-slate" role="status">
            <RefreshCw className="size-4 animate-spin" aria-hidden /> Setting up your plan…
          </p>
        ) : (
          <EmptyState
            title="No plan yet"
            body="Choose the Single plan for one child or the Family plan for up to 4 children."
            action={
              <Link href="/parent/plan">
                <Button>Choose a plan</Button>
              </Link>
            }
          />
        )
      ) : (
        <>
          <section aria-labelledby="plan-h" className="grid gap-8 border-y border-line py-6 md:grid-cols-[1fr_auto]">
            <div>
              <h2 id="plan-h" className="flex flex-wrap items-center gap-3 font-display text-2xl font-bold text-ink">
                {sub.planName} · {INTERVAL_LABELS[sub.interval]} <Badge tone={STATE_TONE[sub.access]}>{sub.cancelAtPeriodEnd && live ? "Ending" : ACCESS_STATE_LABELS[sub.access]}</Badge>
              </h2>
              <p className="mt-2 text-ink">
                {sub.access === "trial" && sub.trialEnd
                  ? sub.cancelAtPeriodEnd
                    ? `Free trial until ${formatDate(sub.trialEnd)}. Your plan ends then and nothing is charged.`
                    : `Free trial until ${formatDate(sub.trialEnd)}. Your first payment of ${formatPence(sub.amountPence)} is taken then.`
                  : sub.access === "ended"
                    ? "Your plan has ended."
                    : sub.access === "paused"
                      ? "Learning is paused because the payment didn't go through. Update your card to continue."
                      : sub.access === "grace"
                        ? `Your last payment didn't go through. Update your card${sub.graceEndsAt ? ` by ${formatDate(sub.graceEndsAt)}` : ""} to keep learning going.`
                        : sub.cancelAtPeriodEnd
                          ? `Your plan ends on ${formatDate(sub.currentPeriodEnd)}. You keep access until then.`
                          : `Renews on ${formatDate(sub.currentPeriodEnd)} for ${formatPence(sub.amountPence)}.`}
              </p>
              {sub.pendingChange && (
                <p className="mt-2 text-sm text-slate">
                  Changing to the {sub.pendingChange.planName} ({INTERVAL_LABELS[sub.pendingChange.interval].toLowerCase()}) on {formatDate(sub.pendingChange.effectiveAt)}.
                </p>
              )}
              {sub.priceUpdate && (
                <p className="mt-2 text-sm">
                  New price {formatPence(sub.priceUpdate.toPence)} (you pay {formatPence(sub.priceUpdate.fromPence)}).{" "}
                  <Link href="/parent/billing/price-update" className="font-semibold text-primary hover:underline">
                    Review the new price
                  </Link>
                </p>
              )}
              {sub.card && (
                <p className="mt-3 flex items-center gap-2 text-sm text-slate">
                  <CreditCard className="size-4" aria-hidden /> {sub.card.brand.toUpperCase()} ending {sub.card.last4} · expires {String(sub.card.expMonth).padStart(2, "0")}/{sub.card.expYear}
                </p>
              )}
            </div>
            <div className="flex flex-wrap content-start gap-2 md:justify-end">
              {live && (
                <Link href="/parent/plan">
                  <Button variant="outline">Change plan</Button>
                </Link>
              )}
              <Button variant="outline" onClick={portal.open} loading={portal.busy}>
                <CreditCard className="size-4" aria-hidden /> Update card
              </Button>
              {live &&
                (sub.cancelAtPeriodEnd ? (
                  <Button onClick={() => act(parentBillingService.resume, "Your plan will continue")} loading={busy}>
                    Resume plan
                  </Button>
                ) : (
                  <Button variant="ghost" className="text-danger" onClick={() => setConfirmCancel(true)}>
                    Cancel plan
                  </Button>
                ))}
              {!live && (
                <Link href="/parent/plan">
                  <Button>Choose a plan</Button>
                </Link>
              )}
            </div>
          </section>

          <section aria-labelledby="covered-h" className="mt-10">
            <SectionTitle>
              <span id="covered-h">Children on your plan</span>
            </SectionTitle>
            {covered.length ? (
              <ul className="flex flex-wrap gap-4">
                {covered.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-line">
                    <Avatar id={c.avatarId as never} size={40} />
                    <span>
                      <span className="block font-semibold text-ink">{c.nickname}</span>
                      <span className="text-sm text-slate">Year {c.yearGroup} Maths and English</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-slate">No children on the plan yet.</p>
            )}
          </section>
        </>
      )}

      <section aria-labelledby="inv-h" className="mt-10">
        <SectionTitle>
          <span id="inv-h">Invoices</span>
        </SectionTitle>
        {data.invoices.length === 0 ? (
          <p className="text-slate">No invoices yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-slate">
              <tr>
                <th scope="col" className="py-2 pr-3">Date</th>
                <th scope="col" className="py-2 pr-3">Invoice</th>
                <th scope="col" className="py-2 pr-3">Amount</th>
                <th scope="col" className="py-2 pr-3">Status</th>
                <th scope="col" className="py-2 text-right">
                  <span className="sr-only">Links</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.invoices.map((i) => (
                <tr key={i.id}>
                  <td className="py-2 pr-3">{formatDate(i.paidAt ?? i.createdAt)}</td>
                  <td className="py-2 pr-3 font-mono text-xs">{i.number || "—"}</td>
                  <td className="py-2 pr-3 tabular">
                    {formatPence(i.amountPence)}
                    {i.amountRefundedPence > 0 && <span className="ml-1 text-xs text-slate">({formatPence(i.amountRefundedPence)} refunded)</span>}
                  </td>
                  <td className="py-2 pr-3">
                    {i.amountPence === 0 && i.status === "paid" ? (
                      <Badge tone="primary">Free trial</Badge>
                    ) : (
                      <Badge tone={i.status === "paid" ? "success" : i.status === "open" ? "warning" : "neutral"}>{i.status === "paid" ? "Paid" : i.status === "open" ? "Unpaid" : i.status}</Badge>
                    )}
                  </td>
                  <td className="py-2 text-right">
                    {(i.pdfUrl || i.hostedUrl) && (
                      <a href={i.pdfUrl || i.hostedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                        {i.pdfUrl ? "PDF" : "View"} <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel your plan?"
        body={
          sub?.access === "trial"
            ? "Your free trial continues until it ends, then your plan stops and nothing is charged."
            : `Your children keep learning until ${formatDate(sub?.currentPeriodEnd)}. After that the plan stops. Their progress is saved.`
        }
        confirmLabel="Cancel plan"
        loading={busy}
        onConfirm={() => act(parentBillingService.cancel, "Your plan is cancelled. Access continues until the end of the period.")}
      />
    </>
  );
}
