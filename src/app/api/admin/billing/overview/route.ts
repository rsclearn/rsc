import { type NextRequest } from "next/server";
import { Child } from "@/server/models/child.model";
import { Invoice } from "@/server/models/invoice.model";
import { Parent } from "@/server/models/parent.model";
import { Subscription } from "@/server/models/subscription.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { accessStateOf } from "@/server/lib/billing";
import { recentInvoices, toPaymentRows } from "@/server/lib/admin-billing";
import type { BillingOverviewDto } from "@/services/admin/billing/billing.types";

/** Dashboard figures: families, plans by state, monthly recurring revenue, payments in the last N days. */
export const GET = handle(async (req: NextRequest) => {
  await requireAdmin();
  const days = Math.min(365, Math.max(1, Number(req.nextUrl.searchParams.get("days")) || 28));
  const since = new Date(Date.now() - days * 86_400_000);
  const [parents, learners, signups, subs, paidInRange, failedInRange, recent] = await Promise.all([
    Parent.countDocuments(),
    Child.countDocuments(),
    Parent.countDocuments({ createdAt: { $gte: since } }),
    Subscription.find({ status: { $in: ["trialing", "active", "past_due", "unpaid", "paused"] } }).select("status interval amountPence graceEndsAt currentPeriodEnd cancelAtPeriodEnd").lean(),
    Invoice.aggregate<{ paid: number; refunded: number }>([{ $match: { paidAt: { $gte: since } } }, { $group: { _id: null, paid: { $sum: "$amountPaidPence" }, refunded: { $sum: "$amountRefundedPence" } } }]),
    Subscription.countDocuments({ firstFailedAt: { $gte: since } }),
    recentInvoices(8),
  ]);
  const counts = { trial: 0, active: 0, grace: 0, paused: 0, cancelling: 0 };
  let mrr = 0;
  for (const s of subs) {
    const state = accessStateOf(s);
    if (state === "trial") counts.trial++;
    else if (state === "active") counts.active++;
    else if (state === "grace") counts.grace++;
    else if (state === "paused") counts.paused++;
    if (s.cancelAtPeriodEnd) counts.cancelling++;
    if (state === "active" || state === "grace") mrr += s.interval === "year" ? Math.round(s.amountPence / 12) : s.amountPence;
  }
  const body: BillingOverviewDto = {
    days,
    parents,
    learners,
    signups,
    subscriptions: counts,
    mrrPence: mrr,
    revenuePence: paidInRange[0]?.paid ?? 0,
    refundedPence: paidInRange[0]?.refunded ?? 0,
    failedPayments: failedInRange,
    recentPayments: await toPaymentRows(recent),
  };
  return ok(body);
});
