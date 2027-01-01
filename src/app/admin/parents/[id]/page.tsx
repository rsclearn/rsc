"use client";
/**
 * One family: account, children, plan (with cancel), payments (with refund) and children's logins.
 * Every cancel and refund needs a reason.
 */
import * as React from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, KeyRound } from "lucide-react";
import { Avatar } from "@/components/brand";
import { Badge, Button, ErrorState, Field, PageHeader, PageSkeleton, SectionTitle, Select } from "@/components/ui";
import { BackLink, DL, ReasonDialog } from "@/components/admin/common";
import { AccessBadge, PaymentStatusBadge } from "@/components/admin/billing-badges";
import { formatPence, INTERVAL_LABELS } from "@/config/billing";
import { adminAccountsService } from "@/services/admin/accounts/accounts.service";
import { adminBillingService } from "@/services/admin/billing/billing.service";
import type { InvoiceDto } from "@/services/parent/billing/billing.types";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";
import { formatDate, formatDateTime } from "@/lib/utils";

const OUTCOME: Record<string, string> = {
  success: "Logged in",
  wrong_pin: "Wrong PIN",
  locked: "Locked after 5 wrong PINs",
  unlocked: "Unlocked",
  pin_reset: "PIN changed",
};

export default function ParentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApiData(() => adminAccountsService.parent(id), [id]);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelWhen, setCancelWhen] = React.useState<"period_end" | "now">("period_end");
  const [refundFor, setRefundFor] = React.useState<InvoiceDto | null>(null);
  const [unlockFor, setUnlockFor] = React.useState<{ id: string; nickname: string } | null>(null);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <PageSkeleton rows={8} />;
  const { parent, consent, children, activity, billing } = data;
  const sub = billing.subscription;
  const live = !!sub && sub.access !== "ended";
  const childName = (cid?: string) => children.find((c) => c.id === cid)?.nickname ?? "A child";

  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast.success(done);
      reload();
    } catch (e) {
      showFormError(e);
      throw e;
    }
  };

  return (
    <>
      <BackLink href="/admin/parents">Parents</BackLink>
      <PageHeader title={parent.name} description={parent.email} />

      <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-12">
          <section aria-labelledby="plan-h">
            <SectionTitle
              action={
                live && !sub.cancelAtPeriodEnd ? (
                  <Button size="sm" variant="outline" className="text-danger" onClick={() => setCancelOpen(true)}>
                    Cancel plan
                  </Button>
                ) : null
              }
            >
              <span id="plan-h">Plan</span>
            </SectionTitle>
            {!sub ? (
              <p className="text-sm text-slate">No plan. {billing.trialUsed ? "Free trial already used." : "Free trial not used yet."}</p>
            ) : (
              <DL
                items={[
                  ["Plan", `${sub.planName} · ${INTERVAL_LABELS[sub.interval]} · ${formatPence(sub.amountPence)}`],
                  ["State", <AccessBadge key="s" access={sub.access} ending={sub.cancelAtPeriodEnd} />],
                  ...(sub.trialEnd ? ([["Trial ends", formatDate(sub.trialEnd)]] as [string, string][]) : []),
                  ["Paid until", formatDate(sub.currentPeriodEnd)],
                  ...(sub.graceEndsAt ? ([["Grace until", formatDate(sub.graceEndsAt)]] as [string, string][]) : []),
                  ["Children on plan", sub.childIds.map(childName).join(", ") || "None"],
                  ...(sub.pendingChange
                    ? ([["Scheduled change", `${sub.pendingChange.planName} (${INTERVAL_LABELS[sub.pendingChange.interval].toLowerCase()}) on ${formatDate(sub.pendingChange.effectiveAt)}`]] as [string, string][])
                    : []),
                  ...(sub.priceUpdate ? ([["Price update", `Pays ${formatPence(sub.priceUpdate.fromPence)}, new price ${formatPence(sub.priceUpdate.toPence)} (not approved yet)`]] as [string, string][]) : []),
                  ["Card", sub.card ? `${sub.card.brand.toUpperCase()} •••• ${sub.card.last4} · ${String(sub.card.expMonth).padStart(2, "0")}/${sub.card.expYear}` : "None"],
                ]}
              />
            )}
          </section>

          <section aria-labelledby="ch-h">
            <SectionTitle>
              <span id="ch-h">Children</span>
            </SectionTitle>
            {children.length === 0 ? (
              <p className="text-sm text-slate">No children added yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {children.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                    <Avatar id={c.avatarId} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{c.nickname}</div>
                      <div className="text-sm text-slate">
                        Year {c.yearGroup}
                        {sub?.childIds.includes(c.id) && live ? " · on the plan" : " · not on a plan"}
                      </div>
                    </div>
                    {c.locked ? (
                      <Button size="sm" variant="outline" onClick={() => setUnlockFor({ id: c.id, nickname: c.nickname })}>
                        <KeyRound className="size-4" aria-hidden /> Unlock PIN
                      </Button>
                    ) : (
                      <Badge tone="success">PIN ok</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="pay-h">
            <SectionTitle>
              <span id="pay-h">Payments</span>
            </SectionTitle>
            {billing.invoices.length === 0 ? (
              <p className="text-sm text-slate">No payments yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {billing.invoices.map((i) => {
                  const refundable = i.status === "paid" && i.amountRefundedPence < i.amountPence;
                  return (
                    <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                      <span className="font-mono text-xs text-slate">{i.number || "—"}</span>
                      <span>{formatDate(i.paidAt ?? i.createdAt)}</span>
                      <span className="ml-auto tabular">
                        {formatPence(i.amountPence)}
                        {i.amountRefundedPence > 0 && <span className="ml-1 text-xs text-slate">({formatPence(i.amountRefundedPence)} refunded)</span>}
                      </span>
                      <PaymentStatusBadge amountPence={i.amountPence} status={i.status} refunded={i.amountRefundedPence > 0 && i.amountRefundedPence >= i.amountPence} />
                      {i.hostedUrl && (
                        <a href={i.hostedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                          View <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                      )}
                      {refundable && (
                        <Button size="sm" variant="ghost" className="text-danger" onClick={() => setRefundFor(i)}>
                          Refund
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-10">
          <section>
            <SectionTitle>Account</SectionTitle>
            <DL
              items={[
                ["Joined", formatDate(parent.createdAt)],
                ["Family code", <span key="fc" className="font-mono">{parent.familyCode}</span>],
                ["Consent", `Terms ${consent.termsVersion}, Privacy ${consent.privacyVersion}`],
                ["Consent time", formatDateTime(consent.acceptedAt)],
                ["Stripe customer", billing.stripeCustomerId ? <span key="sc" className="font-mono text-xs">{billing.stripeCustomerId}</span> : "Not created yet"],
              ]}
            />
          </section>
          <section>
            <SectionTitle>Children&apos;s logins</SectionTitle>
            {activity.length === 0 ? (
              <p className="text-sm text-slate">No logins yet.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {activity.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3 py-2">
                    <span className="text-ink">
                      {childName(a.childId)}: {OUTCOME[a.outcome] ?? a.outcome}
                    </span>
                    <span className="shrink-0 text-slate tabular">{formatDateTime(a.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <ReasonDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this family's plan?"
        description="The reason is kept in Stripe and the server log."
        confirmLabel="Cancel plan"
        tone="danger"
        onConfirm={(reason) => run(() => adminBillingService.cancelSubscription(billing.subscriptionId!, { when: cancelWhen, reason }), "Plan cancelled")}
      >
        <Field id="cancel-when" label="When">
          <Select value={cancelWhen} onChange={(e) => setCancelWhen(e.target.value as "period_end" | "now")}>
            <option value="period_end">At the end of the paid period (keeps access until then)</option>
            <option value="now">Straight away (access stops now, no refund)</option>
          </Select>
        </Field>
      </ReasonDialog>
      <ReasonDialog
        open={!!refundFor}
        onOpenChange={(v) => !v && setRefundFor(null)}
        title={`Refund ${refundFor ? formatPence(refundFor.amountPence - refundFor.amountRefundedPence) : ""}?`}
        description="The money goes back to the card in Stripe. The plan itself is not changed (cancel it separately if needed)."
        confirmLabel="Refund"
        tone="danger"
        onConfirm={(reason) => run(() => adminBillingService.refund(refundFor!.id, reason), "Refund sent")}
      />
      <ReasonDialog
        open={!!unlockFor}
        onOpenChange={(v) => !v && setUnlockFor(null)}
        title={`Unlock ${unlockFor?.nickname}'s profile?`}
        confirmLabel="Unlock"
        onConfirm={(reason) => run(() => adminAccountsService.unlockLearner(unlockFor!.id, { reason }), "Profile unlocked")}
      />
    </>
  );
}
