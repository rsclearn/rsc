import { requireParent } from "@/server/lib/guards";
import { AppError, handle, ok } from "@/server/lib/http";
import { requireLiveSubscription } from "@/server/lib/billing-guard";
import { checkoutPrice, refreshFromStripe } from "@/server/lib/subscriptions";
import { getStripe, stripeErrorToApp } from "@/server/lib/stripe";

/**
 * The parent approves the plan's new price. It applies from the next payment (no charge now).
 * Until they approve, they keep paying their current price.
 */
export const POST = handle(async () => {
  const { parentId } = await requireParent();
  const sub = await requireLiveSubscription(parentId);
  if (sub.pendingChange) throw new AppError(409, "change_pending", "You have a plan change waiting for your next renewal. Approve the new price after it starts.");
  const priced = await checkoutPrice(sub.planCode as "single" | "family", sub.interval as "month" | "year");
  if (!priced?.price.stripePriceId) throw new AppError(503, "plan_not_synced", "The new price isn't ready yet. Please try again later.");
  if (priced.price.stripePriceId === sub.stripePriceId) return ok({ approved: true, unchanged: true });
  try {
    const stripe = getStripe();
    const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
    await stripe.subscriptions.update(sub.stripeSubscriptionId, {
      items: [{ id: stripeSub.items.data[0].id, price: priced.price.stripePriceId }],
      proration_behavior: "none",
    });
    await refreshFromStripe(sub.stripeSubscriptionId);
    return ok({ approved: true, newAmountPence: priced.price.amountPence });
  } catch (error) {
    stripeErrorToApp(error);
  }
});
