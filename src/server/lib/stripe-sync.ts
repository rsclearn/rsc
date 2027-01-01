import "server-only";
import { CURRENCY, type PlanCode } from "@/config/billing";
import { Plan } from "@/server/models/plan.model";
import { env } from "./env";
import { getStripe } from "./stripe";

export interface StripeSyncResult {
  synced: boolean;
  /** Why nothing was sent (e.g. keys not set yet). */
  skipped?: string;
  createdPrices: number;
}

/**
 * Make sure the plan exists in Stripe as a product, with a Stripe price for every CURRENT plan price.
 * Stripe prices can't be edited, so a new price is created whenever the amount changes; older Stripe
 * prices stay active because existing subscribers still pay them. Safe to run again.
 */
export async function syncPlanToStripe(code: PlanCode): Promise<StripeSyncResult> {
  if (!env.stripeConfigured) return { synced: false, skipped: "Stripe keys are not set yet", createdPrices: 0 };
  const stripe = getStripe();
  const plan = await Plan.findOne({ code });
  if (!plan) return { synced: false, skipped: "Plan not found", createdPrices: 0 };

  if (!plan.stripeProductId) {
    const product = await stripe.products.create(
      { name: `RSC Learn ${plan.name}`, metadata: { planCode: plan.code } },
      { idempotencyKey: `rsc-product-${plan.code}-${plan._id.toString()}` },
    );
    plan.stripeProductId = product.id;
  } else {
    await stripe.products.update(plan.stripeProductId, { name: `RSC Learn ${plan.name}` });
  }

  let createdPrices = 0;
  for (const price of plan.prices) {
    if (!price.current || price.stripePriceId) continue;
    const created = await stripe.prices.create(
      {
        product: plan.stripeProductId,
        currency: CURRENCY,
        unit_amount: price.amountPence,
        recurring: { interval: price.interval as "month" | "year" },
        nickname: `${plan.name} ${price.interval === "month" ? "monthly" : "yearly"}`,
        metadata: { planCode: plan.code, interval: price.interval },
      },
      { idempotencyKey: `rsc-price-${price._id.toString()}` },
    );
    price.stripePriceId = created.id;
    createdPrices++;
  }
  await plan.save();
  return { synced: true, createdPrices };
}

export async function syncAllPlansToStripe() {
  const plans = await Plan.find().select("code").lean();
  const results: Record<string, StripeSyncResult> = {};
  for (const p of plans) results[p.code] = await syncPlanToStripe(p.code as PlanCode);
  return results;
}
