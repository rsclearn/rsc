import { Subscription } from "@/server/models/subscription.model";
import { requireParent } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { requireLiveSubscription } from "@/server/lib/billing-guard";
import { refreshFromStripe } from "@/server/lib/subscriptions";
import { getStripe, idOf, stripeErrorToApp } from "@/server/lib/stripe";

/**
 * Cancel at the end of the paid period (or at the end of the free trial: then nothing is charged).
 * Access continues until then. Any scheduled plan change is dropped.
 */
export const POST = handle(async () => {
  const { parentId } = await requireParent();
  const sub = await requireLiveSubscription(parentId);
  const stripe = getStripe();
  try {
    const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
    const scheduleId = idOf(stripeSub.schedule);
    if (scheduleId) await stripe.subscriptionSchedules.release(scheduleId);
    await stripe.subscriptions.update(sub.stripeSubscriptionId, { cancel_at_period_end: true });
    await Subscription.updateOne({ _id: sub._id }, { $set: { pendingChange: null } });
    await refreshFromStripe(sub.stripeSubscriptionId);
    return ok({ cancelled: true });
  } catch (error) {
    stripeErrorToApp(error);
  }
});
