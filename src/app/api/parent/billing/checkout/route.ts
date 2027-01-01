import { type NextRequest } from "next/server";
import { planChoiceSchema } from "@/forms/parent/billing.form";
import { Parent } from "@/server/models/parent.model";
import { Subscription } from "@/server/models/subscription.model";
import { requireParent } from "@/server/lib/guards";
import { AppError, appOrigin, handle, ok, readBody } from "@/server/lib/http";
import { accessStateOf, canLearn, currentSubscription, getBillingSettings } from "@/server/lib/billing";
import { assertChildrenFit } from "@/server/lib/billing-actions";
import { checkoutPrice, ensureStripeCustomer } from "@/server/lib/subscriptions";
import { env } from "@/server/lib/env";
import { getStripe } from "@/server/lib/stripe";

/**
 * Start a new subscription: Stripe Checkout takes the card. The free trial (once per parent account)
 * means no payment until it ends; cancelling during the trial costs nothing. The subscription and
 * access are switched on by the Stripe webhook when checkout completes.
 */
export const POST = handle(async (req: NextRequest) => {
  const { parentId } = await requireParent();
  const choice = await readBody(req, planChoiceSchema);
  await assertChildrenFit(parentId, choice);

  const existing = await currentSubscription(parentId);
  if (existing && (canLearn(accessStateOf(existing)) || accessStateOf(existing) === "paused")) {
    throw new AppError(409, "already_subscribed", "You already have a plan. Change it from Subscription & Billing.");
  }
  const priced = await checkoutPrice(choice.planCode, choice.interval);
  if (!priced?.price.stripePriceId) throw new AppError(503, "plan_not_synced", "This plan isn't ready for payments yet. Please try again later.");

  const stripe = getStripe();
  const [customerId, parent, settings] = await Promise.all([ensureStripeCustomer(parentId), Parent.findById(parentId).select("trialUsed").lean(), getBillingSettings()]);
  const trialDays = !parent?.trialUsed && settings.trialDays > 0 ? settings.trialDays : 0;

  // Our record is created first (status "incomplete"); the webhook links it to the Stripe subscription.
  const record = await Subscription.create({
    parentId,
    planCode: choice.planCode,
    interval: choice.interval,
    childIds: choice.childIds,
    stripeCustomerId: customerId,
    stripePriceId: priced.price.stripePriceId,
    amountPence: priced.price.amountPence,
    status: "incomplete",
  });

  const site = appOrigin(req, env.siteUrl);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: record._id.toString(),
    line_items: [{ price: priced.price.stripePriceId, quantity: 1 }],
    payment_method_collection: "always",
    // Prices are in pounds only: don't let Stripe convert them to the visitor's local currency.
    adaptive_pricing: { enabled: false },
    subscription_data: {
      ...(trialDays ? { trial_period_days: trialDays, trial_settings: { end_behavior: { missing_payment_method: "cancel" } } } : {}),
      metadata: { subscriptionRecordId: record._id.toString(), parentId: String(parentId), planCode: choice.planCode, interval: choice.interval },
    },
    metadata: { subscriptionRecordId: record._id.toString(), parentId: String(parentId) },
    success_url: `${site}/parent/billing?checkout=success`,
    cancel_url: `${site}/parent/plan?checkout=cancelled`,
  });
  record.stripeCheckoutSessionId = session.id;
  await record.save();
  return ok({ url: session.url });
});
