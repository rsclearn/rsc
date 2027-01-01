import "server-only";
import type { Types } from "mongoose";
import { BILLING_DEFAULTS, BILLING_INTERVALS, SEED_PLANS, type AccessState, type BillingInterval } from "@/config/billing";
import { BillingSettings, type BillingSettingsRecord } from "@/server/models/billing-settings.model";
import { Plan, type PlanRecord } from "@/server/models/plan.model";
import { Subscription, type SubscriptionRecord } from "@/server/models/subscription.model";
import type { BillingSettingsDto } from "@/services/admin/billing/billing.types";
import type { PublicPlanDto, PublicPlansResponse } from "@/services/public/plans/plans.types";

type Id = Types.ObjectId | string;
type PlanDoc = PlanRecord & { _id: Types.ObjectId };
type SubscriptionDoc = SubscriptionRecord & { _id: Types.ObjectId };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* ---------------- Settings ---------------- */

/** The admin billing settings, created with the defaults the first time. */
export async function getBillingSettings(): Promise<BillingSettingsRecord> {
  const existing = await BillingSettings.findOne({ key: "global" }).lean();
  if (existing) return existing;
  return (await BillingSettings.findOneAndUpdate({ key: "global" }, { $setOnInsert: { key: "global" } }, { upsert: true, returnDocument: "after" }).lean())!;
}

export function toSettingsDto(s: BillingSettingsRecord): BillingSettingsDto {
  return {
    trialDays: s.trialDays ?? BILLING_DEFAULTS.trialDays,
    graceDays: s.graceDays ?? BILLING_DEFAULTS.graceDays,
    unpaidCancelDays: s.unpaidCancelDays ?? BILLING_DEFAULTS.unpaidCancelDays,
    yearMoveUp: s.yearMoveUp?.month && s.yearMoveUp?.day ? { month: s.yearMoveUp.month, day: s.yearMoveUp.day } : null,
  };
}

export const yearMoveUpLabel = (s: BillingSettingsDto) => (s.yearMoveUp ? `${s.yearMoveUp.day} ${MONTHS[s.yearMoveUp.month - 1]}` : null);

/* ---------------- Plans ---------------- */

/** Create the two approved plans if the database has none (safe to call again). */
export async function ensurePlans() {
  for (const [order, p] of SEED_PLANS.entries()) {
    await Plan.updateOne(
      { code: p.code },
      {
        $setOnInsert: {
          code: p.code,
          name: p.name,
          tagline: p.tagline,
          features: p.features,
          childLimit: p.childLimit,
          order,
          prices: BILLING_INTERVALS.map((interval) => ({ interval, amountPence: p.prices[interval], current: true })),
        },
      },
      { upsert: true },
    );
  }
}

export const currentPrice = (plan: Pick<PlanDoc, "prices">, interval: BillingInterval) =>
  plan.prices.find((p) => p.interval === interval && p.current) ?? null;

/** Active plans in display order (created on first use). */
export async function activePlans(): Promise<PlanDoc[]> {
  let plans = await Plan.find({ active: true }).sort({ order: 1 }).lean();
  if (!plans.length && !(await Plan.exists({}))) {
    await ensurePlans();
    plans = await Plan.find({ active: true }).sort({ order: 1 }).lean();
  }
  return plans;
}

export function toPublicPlan(p: PlanDoc): PublicPlanDto {
  return {
    code: p.code as PublicPlanDto["code"],
    name: p.name,
    tagline: p.tagline ?? "",
    features: p.features ?? [],
    childLimit: p.childLimit,
    prices: { month: currentPrice(p, "month")?.amountPence ?? null, year: currentPrice(p, "year")?.amountPence ?? null },
  };
}

export async function publicPlans(): Promise<PublicPlansResponse> {
  const [plans, settings] = await Promise.all([activePlans(), getBillingSettings()]);
  const s = toSettingsDto(settings);
  return { plans: plans.map(toPublicPlan), trialDays: s.trialDays, yearMoveUpLabel: yearMoveUpLabel(s) };
}

/** Children one parent account may have: the largest plan (the Family limit, an admin setting). */
export async function familyChildLimit(): Promise<number> {
  const plans = await Plan.find().select("childLimit").lean();
  return plans.length ? Math.max(...plans.map((p) => p.childLimit)) : BILLING_DEFAULTS.familyChildLimit;
}

/* ---------------- Access ---------------- */

/** The family's latest subscription that got past checkout (null if they never subscribed). */
export async function currentSubscription(parentId: Id): Promise<SubscriptionDoc | null> {
  return Subscription.findOne({ parentId, status: { $nin: ["incomplete", "incomplete_expired"] } })
    .sort({ createdAt: -1 })
    .lean();
}

/**
 * What the subscription means right now. Children can learn in trial, active and grace.
 * After a failed payment, access continues until `graceEndsAt`, then pauses until the card is fixed.
 * A plan cancelled at period end keeps access until then (Stripe keeps it "active"); once Stripe marks it
 * "canceled" (period over, or cancelled straight away) access has ended.
 */
export function accessStateOf(sub: Pick<SubscriptionDoc, "status" | "graceEndsAt" | "currentPeriodEnd"> | null, now = new Date()): AccessState {
  if (!sub) return "none";
  switch (sub.status) {
    case "trialing":
      return "trial";
    case "active":
      return "active";
    case "past_due":
      // No grace date yet means the "payment failed" event hasn't been handled yet: still in grace.
      return !sub.graceEndsAt || now <= sub.graceEndsAt ? "grace" : "paused";
    case "unpaid":
    case "paused":
      return "paused";
    case "canceled":
      // Stripe only marks a plan "canceled" once it has really ended (a cancel at period end stays
      // "active" until then), or when it was cancelled straight away. Either way, access is over.
      return "ended";
    default:
      return "none";
  }
}

export const canLearn = (state: AccessState) => state === "trial" || state === "active" || state === "grace";

/**
 * Whether a child may learn, and which year group they may open. A child opens only their own year
 * group, and only when they are on the family's subscription and it gives access.
 */
export async function childLearningAccess(child: { _id: Id; parentId: Id; yearGroup: number }) {
  const sub = await currentSubscription(child.parentId);
  const state = accessStateOf(sub);
  const onPlan = !!sub && sub.childIds.some((id) => String(id) === String(child._id));
  return { state, allowed: canLearn(state) && onPlan, onPlan, yearGroup: child.yearGroup };
}
