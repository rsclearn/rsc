import { Subscription } from "@/server/models/subscription.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { ensurePlans, getBillingSettings, toSettingsDto } from "@/server/lib/billing";
import { Plan } from "@/server/models/plan.model";
import { env } from "@/server/lib/env";
import type { AdminPlansResponse } from "@/services/admin/billing/billing.types";

const LIVE_STATUSES = ["trialing", "active", "past_due", "unpaid", "paused"];

/** Both plans with every price (current and older ones still being paid) and the billing settings. */
export const GET = handle(async () => {
  await requireAdmin();
  await ensurePlans();
  const [plans, settings, byPrice, byPlan] = await Promise.all([
    Plan.find().sort({ order: 1 }).lean(),
    getBillingSettings(),
    Subscription.aggregate<{ _id: string; n: number }>([{ $match: { status: { $in: LIVE_STATUSES } } }, { $group: { _id: "$stripePriceId", n: { $sum: 1 } } }]),
    Subscription.aggregate<{ _id: string; n: number }>([{ $match: { status: { $in: LIVE_STATUSES } } }, { $group: { _id: "$planCode", n: { $sum: 1 } } }]),
  ]);
  const subscribers = new Map(byPrice.map((r) => [r._id, r.n]));
  const body: AdminPlansResponse = {
    plans: plans.map((p) => ({
      code: p.code as AdminPlansResponse["plans"][number]["code"],
      name: p.name,
      tagline: p.tagline ?? "",
      features: p.features ?? [],
      childLimit: p.childLimit,
      active: p.active,
      stripeProductId: p.stripeProductId ?? null,
      activeSubscriptions: byPlan.find((r) => r._id === p.code)?.n ?? 0,
      prices: [...p.prices]
        .sort((a, b) => Number(b.current) - Number(a.current) || +new Date(b.createdAt) - +new Date(a.createdAt))
        .map((pr) => ({
          id: pr._id.toString(),
          interval: pr.interval as "month" | "year",
          amountPence: pr.amountPence,
          current: pr.current,
          stripePriceId: pr.stripePriceId ?? null,
          createdAt: new Date(pr.createdAt).toISOString(),
          subscribers: pr.stripePriceId ? (subscribers.get(pr.stripePriceId) ?? 0) : 0,
        })),
    })),
    settings: toSettingsDto(settings),
    stripeConfigured: env.stripeConfigured,
  };
  return ok(body);
});
