import "server-only";
import type { Types } from "mongoose";
import { AppError } from "./http";
import { accessStateOf, currentSubscription } from "./billing";

/** The family's subscription that can still be changed (not ended, linked to Stripe). */
export async function requireLiveSubscription(parentId: Types.ObjectId | string) {
  const sub = await currentSubscription(parentId);
  if (!sub || !sub.stripeSubscriptionId || accessStateOf(sub) === "ended") throw new AppError(409, "no_plan", "You don't have an active plan. Choose one first.");
  return sub as typeof sub & { stripeSubscriptionId: string };
}
