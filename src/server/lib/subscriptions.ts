import "server-only";
import type Stripe from "stripe";
import type { Types } from "mongoose";
import type { BillingInterval, PlanCode } from "@/config/billing";
import { Parent } from "@/server/models/parent.model";
import { Plan } from "@/server/models/plan.model";
import { Subscription, type SubscriptionRecord } from "@/server/models/subscription.model";
import { currentPrice } from "./billing";
import { getStripe, idOf, periodEndOf, toDate } from "./stripe";

type SubscriptionDoc = SubscriptionRecord & { _id: Types.ObjectId };

/** Which plan and billing period a Stripe price belongs to (current or older prices). */
export async function planForPrice(stripePriceId: string | null | undefined): Promise<{ planCode: PlanCode; interval: BillingInterval } | null> {
  if (!stripePriceId) return null;
  const plan = await Plan.findOne({ "prices.stripePriceId": stripePriceId }).lean();
  const price = plan?.prices.find((p) => p.stripePriceId === stripePriceId);
  return plan && price ? { planCode: plan.code as PlanCode, interval: price.interval as BillingInterval } : null;
}

/** The Stripe price new subscribers pay for a plan and period (must be synced to Stripe). */
export async function checkoutPrice(planCode: PlanCode, interval: BillingInterval) {
  const plan = await Plan.findOne({ code: planCode, active: true }).lean();
  const price = plan ? currentPrice(plan, interval) : null;
  if (!plan || !price) return null;
  return { plan, price };
}

/** The family's Stripe customer, created on first use. */
export async function ensureStripeCustomer(parentId: Types.ObjectId | string): Promise<string> {
  const parent = await Parent.findById(parentId).select("name email stripeCustomerId").lean();
  if (!parent) throw new Error("Parent not found");
  if (parent.stripeCustomerId) return parent.stripeCustomerId;
  const customer = await getStripe().customers.create(
    { name: parent.name, email: parent.email, metadata: { parentId: String(parent._id) } },
    { idempotencyKey: `rsc-customer-${String(parent._id)}` },
  );
  await Parent.updateOne({ _id: parent._id, stripeCustomerId: null }, { $set: { stripeCustomerId: customer.id } });
  return (await Parent.findById(parentId).select("stripeCustomerId").lean())?.stripeCustomerId ?? customer.id;
}

function cardOf(sub: Stripe.Subscription) {
  const pm = sub.default_payment_method;
  if (pm && typeof pm !== "string" && pm.card) {
    return { brand: pm.card.brand, last4: pm.card.last4, expMonth: pm.card.exp_month, expYear: pm.card.exp_year };
  }
  return undefined;
}

/**
 * Copy a Stripe subscription onto our record (status, dates, price, plan, card). Used after every
 * billing action and by the webhook, so the app always reads the latest state.
 * Children are NOT taken from Stripe: they are managed by the app.
 */
export async function syncFromStripe(stripeSub: Stripe.Subscription): Promise<SubscriptionDoc | null> {
  const item = stripeSub.items.data[0];
  const priceId = item?.price?.id ?? null;
  const mapped = await planForPrice(priceId);
  const recordId = stripeSub.metadata?.subscriptionRecordId;

  const existing =
    (await Subscription.findOne({ stripeSubscriptionId: stripeSub.id })) ??
    (recordId ? await Subscription.findById(recordId).catch(() => null) : null);
  if (!existing) return null;

  existing.stripeSubscriptionId = stripeSub.id;
  existing.status = stripeSub.status as SubscriptionRecord["status"];
  existing.trialEnd = toDate(stripeSub.trial_end);
  existing.currentPeriodEnd = periodEndOf(stripeSub);
  existing.cancelAtPeriodEnd = stripeSub.cancel_at_period_end || !!stripeSub.cancel_at;
  existing.canceledAt = toDate(stripeSub.canceled_at);
  existing.stripePriceId = priceId;
  existing.amountPence = item?.price?.unit_amount ?? existing.amountPence;
  if (mapped) {
    // A scheduled change (downgrade / period switch) has now started: apply its children too.
    const pending = existing.pendingChange;
    if (pending && pending.planCode === mapped.planCode && pending.interval === mapped.interval && existing.planCode !== mapped.planCode) {
      if (pending.childIds?.length) existing.childIds = pending.childIds;
    }
    if (pending && pending.planCode === mapped.planCode && pending.interval === mapped.interval) existing.pendingChange = null;
    existing.planCode = mapped.planCode;
    existing.interval = mapped.interval;
  }
  // The free trial is once per family, however the subscription was created.
  if (stripeSub.trial_end) await Parent.updateOne({ _id: existing.parentId, trialUsed: false }, { $set: { trialUsed: true } });
  const card = cardOf(stripeSub);
  if (card) existing.card = card;
  // Payment sorted: clear the failure state.
  if (stripeSub.status === "active" || stripeSub.status === "trialing") {
    existing.graceEndsAt = null;
    existing.firstFailedAt = null;
    existing.lastPaymentError = null;
    existing.remindersSent = [];
  }
  await existing.save();
  return existing.toObject();
}

/**
 * Fetch the subscription from Stripe (with the card) and sync it. A card added in Stripe's portal is
 * saved on the customer, so fall back to the customer's default card.
 */
export async function refreshFromStripe(stripeSubscriptionId: string) {
  const stripe = getStripe();
  const sub = await stripe.subscriptions.retrieve(stripeSubscriptionId, { expand: ["default_payment_method"] });
  if (!sub.default_payment_method) {
    const customerId = idOf(sub.customer);
    if (customerId) {
      const customer = await stripe.customers.retrieve(customerId, { expand: ["invoice_settings.default_payment_method"] });
      if (!customer.deleted && customer.invoice_settings?.default_payment_method && typeof customer.invoice_settings.default_payment_method !== "string") {
        sub.default_payment_method = customer.invoice_settings.default_payment_method;
      }
    }
  }
  return syncFromStripe(sub);
}

export const stripeSubscriptionIdOf = (invoice: Stripe.Invoice) => idOf(invoice.parent?.subscription_details?.subscription ?? null);
