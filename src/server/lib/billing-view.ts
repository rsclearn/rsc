import "server-only";
import type { Types } from "mongoose";
import { formatPence } from "@/config/billing";
import { Child } from "@/server/models/child.model";
import { Invoice } from "@/server/models/invoice.model";
import { Parent } from "@/server/models/parent.model";
import { Plan } from "@/server/models/plan.model";
import type { SubscriptionRecord } from "@/server/models/subscription.model";
import { accessStateOf, currentPrice, currentSubscription, familyChildLimit, publicPlans } from "./billing";
import { env } from "./env";
import type { BillingBannerDto, InvoiceDto, ParentBillingResponse, SubscriptionDto } from "@/services/parent/billing/billing.types";

type Id = Types.ObjectId | string;
type SubscriptionDoc = SubscriptionRecord & { _id: Types.ObjectId };

const DAY = 86_400_000;
const shortDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });

/** The family's subscription as shown on the billing page, including a pending price update. */
export async function toSubscriptionDto(sub: SubscriptionDoc): Promise<SubscriptionDto> {
  const plans = await Plan.find().lean();
  const plan = plans.find((p) => p.code === sub.planCode);
  const latest = plan ? currentPrice(plan, sub.interval) : null;
  const paysOldPrice = !!latest && !!sub.stripePriceId && !!latest.stripePriceId && latest.stripePriceId !== sub.stripePriceId;
  const pendingPlan = sub.pendingChange?.planCode ? plans.find((p) => p.code === sub.pendingChange!.planCode) : null;
  return {
    planCode: sub.planCode as SubscriptionDto["planCode"],
    planName: plan?.name ?? sub.planCode,
    interval: sub.interval as SubscriptionDto["interval"],
    status: sub.status as SubscriptionDto["status"],
    access: accessStateOf(sub),
    amountPence: sub.amountPence,
    trialEnd: sub.trialEnd?.toISOString(),
    currentPeriodEnd: sub.currentPeriodEnd?.toISOString(),
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    graceEndsAt: sub.graceEndsAt?.toISOString(),
    card: sub.card?.last4 ? { brand: sub.card.brand ?? "card", last4: sub.card.last4, expMonth: sub.card.expMonth ?? 0, expYear: sub.card.expYear ?? 0 } : undefined,
    childIds: sub.childIds.map(String),
    pendingChange:
      sub.pendingChange?.planCode && sub.pendingChange.interval
        ? {
            planCode: sub.pendingChange.planCode as SubscriptionDto["planCode"],
            planName: pendingPlan?.name ?? sub.pendingChange.planCode,
            interval: sub.pendingChange.interval as SubscriptionDto["interval"],
            effectiveAt: sub.pendingChange.effectiveAt?.toISOString(),
          }
        : undefined,
    priceUpdate: paysOldPrice && latest && !sub.pendingChange ? { fromPence: sub.amountPence, toPence: latest.amountPence, interval: sub.interval as SubscriptionDto["interval"] } : undefined,
  };
}

/** The messages at the top of every parent page. Most urgent first. */
export function bannersFor(sub: SubscriptionDto | null, hasChildren: boolean, now = new Date()): BillingBannerDto[] {
  const out: BillingBannerDto[] = [];
  if (!sub || sub.access === "ended" || sub.access === "none") {
    if (hasChildren) out.push({ id: "no_plan", tone: "info", text: "Choose a plan to start your children's learning.", action: { label: "Choose a plan", href: "/parent/plan" } });
    return out;
  }
  if (sub.access === "grace") {
    const until = sub.graceEndsAt ? ` by ${shortDate(new Date(sub.graceEndsAt))}` : "";
    out.push({ id: "payment_failed", tone: "danger", text: `Your last payment didn't go through. Please update your card${until} to keep learning going.`, action: { label: "Update card", portal: true } });
  }
  if (sub.access === "paused") {
    out.push({ id: "paused", tone: "danger", text: "Learning is paused because the payment didn't go through. Update your card to continue straight away.", action: { label: "Update card", portal: true } });
  }
  if (sub.access === "trial" && sub.trialEnd && !sub.cancelAtPeriodEnd) {
    const end = new Date(sub.trialEnd);
    if (+end - +now <= 3 * DAY) {
      out.push({ id: "trial_ending", tone: "info", text: `Your free trial ends on ${shortDate(end)}. Your first payment of ${formatPence(sub.amountPence)} will be taken then.`, action: { label: "View plan", href: "/parent/billing" } });
    }
  }
  if (sub.cancelAtPeriodEnd && sub.currentPeriodEnd) {
    out.push({ id: "ending", tone: "warning", text: `Your plan ends on ${shortDate(new Date(sub.currentPeriodEnd))}. Resume it to keep access.`, action: { label: "Resume plan", href: "/parent/billing" } });
  }
  if (sub.card && !sub.cancelAtPeriodEnd) {
    // Expires at the end of its expiry month; warn if that's before (or within 30 days of) the next payment.
    const expires = new Date(Date.UTC(sub.card.expYear, sub.card.expMonth, 1));
    const next = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : now;
    if (+expires - +now < 45 * DAY || expires <= next) {
      out.push({ id: "card_expiring", tone: "warning", text: `Your card ending ${sub.card.last4} expires soon. Please add a new card so your plan continues.`, action: { label: "Update card", portal: true } });
    }
  }
  if (sub.priceUpdate) {
    out.push({
      id: "price_update",
      tone: "info",
      text: `The ${sub.planName} price has changed from ${formatPence(sub.priceUpdate.fromPence)} to ${formatPence(sub.priceUpdate.toPence)}. You keep your current price until you approve the new one.`,
      action: { label: "Review price", href: "/parent/billing/price-update" },
    });
  }
  return out;
}

export function toInvoiceDto(i: { _id: Types.ObjectId; number?: string | null; status: string; amountPence: number; amountPaidPence: number; amountRefundedPence: number; paidAt?: Date | null; createdAt: Date; hostedUrl?: string | null; pdfUrl?: string | null; periodStart?: Date | null; periodEnd?: Date | null }): InvoiceDto {
  return {
    id: i._id.toString(),
    number: i.number ?? "",
    status: i.status,
    amountPence: i.amountPaidPence || i.amountPence,
    amountRefundedPence: i.amountRefundedPence ?? 0,
    paidAt: i.paidAt?.toISOString(),
    createdAt: i.createdAt.toISOString(),
    hostedUrl: i.hostedUrl ?? "",
    pdfUrl: i.pdfUrl ?? "",
    periodStart: i.periodStart?.toISOString(),
    periodEnd: i.periodEnd?.toISOString(),
  };
}

/** Everything the parent billing pages need, in one response. */
export async function parentBilling(parentId: Id): Promise<ParentBillingResponse> {
  const [parent, plansInfo, limit, children, sub, invoices] = await Promise.all([
    Parent.findById(parentId).select("trialUsed").lean(),
    publicPlans(),
    familyChildLimit(),
    Child.find({ parentId }).sort({ createdAt: 1 }).select("nickname yearGroup avatarId").lean(),
    currentSubscription(parentId),
    Invoice.find({ parentId }).sort({ createdAt: -1 }).limit(24).lean(),
  ]);
  const subscription = sub ? await toSubscriptionDto(sub) : null;
  const onPlan = new Set(subscription && subscription.access !== "ended" ? subscription.childIds : []);
  return {
    plans: plansInfo.plans,
    trialDays: plansInfo.trialDays,
    trialAvailable: !parent?.trialUsed && plansInfo.trialDays > 0,
    yearMoveUpLabel: plansInfo.yearMoveUpLabel,
    familyChildLimit: limit,
    children: children.map((c) => ({ id: c._id.toString(), nickname: c.nickname, yearGroup: c.yearGroup, avatarId: c.avatarId, onPlan: onPlan.has(c._id.toString()) })),
    subscription,
    invoices: invoices.map(toInvoiceDto),
    banners: bannersFor(subscription, children.length > 0),
    paymentsEnabled: env.stripeConfigured,
  };
}
