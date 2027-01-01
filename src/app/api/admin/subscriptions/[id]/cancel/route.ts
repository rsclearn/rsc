import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { adminCancelSchema } from "@/forms/admin/billing-actions.form";
import { Subscription } from "@/server/models/subscription.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, handle, notFound, ok, readBody } from "@/server/lib/http";
import { refreshFromStripe } from "@/server/lib/subscriptions";
import { getStripe, idOf, stripeErrorToApp } from "@/server/lib/stripe";

type Ctx = { params: Promise<{ id: string }> };

/** Cancel a family's plan at the end of the period, or straight away (no refund). A reason is required. */
export const POST = handle(async (req: NextRequest, ctx: Ctx) => {
  const { adminId } = await requireAdmin();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Subscription not found.");
  const { when, reason } = await readBody(req, adminCancelSchema);
  const sub = await Subscription.findById(id).lean();
  if (!sub) throw notFound("Subscription not found.");
  if (!sub.stripeSubscriptionId || sub.status === "canceled") throw new AppError(409, "not_active", "This subscription is not active.");
  const stripe = getStripe();
  try {
    const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
    const scheduleId = idOf(stripeSub.schedule);
    if (scheduleId) await stripe.subscriptionSchedules.release(scheduleId);
    if (when === "now") await stripe.subscriptions.cancel(sub.stripeSubscriptionId, { cancellation_details: { comment: `Admin ${adminId}: ${reason}` } });
    else await stripe.subscriptions.update(sub.stripeSubscriptionId, { cancel_at_period_end: true, cancellation_details: { comment: `Admin ${adminId}: ${reason}` } });
    await Subscription.updateOne({ _id: sub._id }, { $set: { pendingChange: null } });
    await refreshFromStripe(sub.stripeSubscriptionId);
    console.info(`[admin] subscription ${id} cancelled (${when}) by ${adminId}: ${reason}`);
    return ok({ cancelled: when });
  } catch (error) {
    stripeErrorToApp(error);
  }
});
