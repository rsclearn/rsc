"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ErrorState, Figure, FigureRow, PageHeader, PageSkeleton, SectionTitle, Select } from "@/components/ui";
import { PaymentStatusBadge } from "@/components/admin/billing-badges";
import { formatPence } from "@/config/billing";
import { adminBillingService } from "@/services/admin/billing/billing.service";
import { useApiData } from "@/lib/use-api";
import { formatDate } from "@/lib/utils";

export default function AdminDashboard() {
  const [days, setDays] = React.useState(28);
  const { data: o, error, loading, reload } = useApiData(() => adminBillingService.overview(days), [days]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !o) return <PageSkeleton rows={6} />;
  const paying = o.subscriptions.active + o.subscriptions.grace;

  return (
    <>
      <PageHeader
        eyebrow="Admin Console"
        title="Dashboard"
        description="Families, plans and payments at a glance."
        actions={
          <Select aria-label="Date range" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 w-auto">
            <option value={7}>Last 7 days</option>
            <option value={28}>Last 4 weeks</option>
            <option value={91}>Last 13 weeks</option>
            <option value={365}>Last 12 months</option>
          </Select>
        }
      />

      <FigureRow className="mb-6">
        <Figure label="Parent accounts" value={o.parents} hint={`${o.signups} new in range`} />
        <Figure label="Learners" value={o.learners} hint="children" />
        <Figure label="Paying plans" value={paying} hint={`${o.subscriptions.trial} on a free trial`} tone="good" />
        <Figure label="Monthly recurring" value={formatPence(o.mrrPence)} hint="yearly plans counted per month" />
      </FigureRow>

      <FigureRow className="mb-10">
        <Figure label="Revenue" value={formatPence(o.revenuePence)} hint={o.refundedPence ? `${formatPence(o.refundedPence)} refunded` : "paid in range"} />
        <Figure label="Payment problems" value={o.subscriptions.grace + o.subscriptions.paused} hint={`${o.subscriptions.grace} in grace · ${o.subscriptions.paused} paused`} tone={o.subscriptions.grace + o.subscriptions.paused ? "warn" : "default"} />
        <Figure label="Failed payments" value={o.failedPayments} hint="first failures in range" tone={o.failedPayments ? "warn" : "default"} />
        <Figure label="Cancelling" value={o.subscriptions.cancelling} hint="end at period end" />
      </FigureRow>

      <section aria-labelledby="pay-h">
        <SectionTitle
          action={
            <Link href="/admin/payments" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              All payments <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <span id="pay-h">Latest payments</span>
        </SectionTitle>
        {o.recentPayments.length === 0 ? (
          <p className="py-4 text-slate">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {o.recentPayments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <Link href={`/admin/parents/${p.parentId}`} className="flex-1 font-semibold text-ink hover:text-primary hover:underline">
                  {p.parentName}
                </Link>
                <span className="text-slate">{formatDate(p.paidAt ?? p.createdAt)}</span>
                <span className="font-semibold tabular">{formatPence(p.amountPence)}</span>
                <PaymentStatusBadge amountPence={p.amountPence} status={p.status} refunded={p.amountRefundedPence > 0 && p.amountRefundedPence >= p.amountPence} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
