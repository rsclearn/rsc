import { type NextRequest } from "next/server";
import { planChoiceSchema } from "@/forms/parent/billing.form";
import { Subscription } from "@/server/models/subscription.model";
import { requireParent } from "@/server/lib/guards";
import { AppError, handle, ok, readBody } from "@/server/lib/http";
import { assertChildrenFit, planRank } from "@/server/lib/billing-actions";
import { requireLiveSubscription } from "@/server/lib/billing-guard";
import { checkoutPrice, refreshFromStripe } from "@/server/lib/subscriptions";
import { getStripe, idOf, stripeErrorToApp } from "@/server/lib/stripe";

/**
 * Change plan, billing period or children.
 * - Children only (same plan and period): straight away (Family: add or remove; Single: during the trial only).
 * - During the free trial: everything changes straight away, nothing is charged.
 * - Upgrade (Single → Family): straight away, the difference is charged now (pro rata).
 * - Downgrade or monthly ↔ yearly: from the next renewal (Stripe subscription schedule); children keep
 *   their access until then.
 */
export const POST = handle(async (req: NextRequest) => {
  const { parentId } = await requireParent();
  const choice = await readBody(req, planChoiceSchema);
  await assertChildrenFit(parentId, choice);
  const sub = await requireLiveSubscription(parentId);
  const stripe = getStripe();

  try {
    const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
    const itemId = stripeSub.items.data[0]?.id;
    const scheduleId = idOf(stripeSub.schedule);
    const samePlan = choice.planCode === sub.planCode && choice.interval === sub.interval;

    // Back to the current plan: drop any scheduled change.
    if (samePlan) {
      if (scheduleId) await stripe.subscriptionSchedules.release(scheduleId);
      const childrenChanged = choice.childIds.sort().join() !== sub.childIds.map(String).sort().join();
      if (childrenChanged && sub.planCode === "single" && sub.status !== "trialing") {
        throw new AppError(409, "single_child_locked", "On the Single plan the child can't be swapped. Move to the Family plan to add another child, or contact support.");
      }
      await Subscription.updateOne({ _id: sub._id }, { $set: { childIds: choice.childIds, pendingChange: null } });
      return ok({ applied: "now" as const });
    }

    const priced = await checkoutPrice(choice.planCode, choice.interval);
    if (!priced?.price.stripePriceId || !itemId) throw new AppError(503, "plan_not_synced", "This plan isn't ready for payments yet. Please try again later.");
    const newPrice = priced.price.stripePriceId;
    const trialing = stripeSub.status === "trialing";
    const upgrade = planRank(choice.planCode) > planRank(sub.planCode);

    if (trialing || upgrade) {
      if (scheduleId) await stripe.subscriptionSchedules.release(scheduleId);
      await stripe.subscriptions.update(sub.stripeSubscriptionId, {
        items: [{ id: itemId, price: newPrice }],
        proration_behavior: trialing ? "none" : "always_invoice",
        payment_behavior: "error_if_incomplete",
      });
      await Subscription.updateOne({ _id: sub._id }, { $set: { childIds: choice.childIds, pendingChange: null } });
      await refreshFromStripe(sub.stripeSubscriptionId);
      return ok({ applied: "now" as const });
    }

    // Downgrade or period switch: starts at the next renewal.
    const schedule = scheduleId ? await stripe.subscriptionSchedules.retrieve(scheduleId) : await stripe.subscriptionSchedules.create({ from_subscription: sub.stripeSubscriptionId });
    const phase = schedule.phases[0];
    const currentPriceId = stripeSub.items.data[0].price.id;
    await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: "release",
      phases: [
        { items: [{ price: currentPriceId, quantity: 1 }], start_date: phase.start_date, end_date: phase.end_date },
        { items: [{ price: newPrice, quantity: 1 }], proration_behavior: "none" },
      ],
    });
    await Subscription.updateOne(
      { _id: sub._id },
      { $set: { pendingChange: { planCode: choice.planCode, interval: choice.interval, childIds: choice.childIds, effectiveAt: new Date(phase.end_date * 1000) } } },
    );
    return ok({ applied: "at_renewal" as const, effectiveAt: new Date(phase.end_date * 1000).toISOString() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    stripeErrorToApp(error);
  }
});
