import { requireParent } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { requireLiveSubscription } from "@/server/lib/billing-guard";
import { refreshFromStripe } from "@/server/lib/subscriptions";
import { getStripe, stripeErrorToApp } from "@/server/lib/stripe";

/** Undo a cancellation before the plan ends. */
export const POST = handle(async () => {
  const { parentId } = await requireParent();
  const sub = await requireLiveSubscription(parentId);
  try {
    await getStripe().subscriptions.update(sub.stripeSubscriptionId, { cancel_at_period_end: false });
    await refreshFromStripe(sub.stripeSubscriptionId);
    return ok({ resumed: true });
  } catch (error) {
    stripeErrorToApp(error);
  }
});
