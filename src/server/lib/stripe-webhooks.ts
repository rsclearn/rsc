import "server-only";
import type Stripe from "stripe";
import type { PlanCode } from "@/config/billing";
import { Invoice } from "@/server/models/invoice.model";
import { Parent } from "@/server/models/parent.model";
import { Plan } from "@/server/models/plan.model";
import { Subscription } from "@/server/models/subscription.model";
import { getBillingSettings } from "./billing";
import { billingEmails } from "./billing-emails";
import { refreshFromStripe, stripeSubscriptionIdOf } from "./subscriptions";
import { getStripe, idOf, toDate } from "./stripe";

const DAY = 86_400_000;

/** Keep a copy of a Stripe invoice for the billing pages and the admin payments list. */
async function saveInvoice(inv: Stripe.Invoice) {
  const customerId = idOf(inv.customer);
  const parent = customerId ? await Parent.findOne({ stripeCustomerId: customerId }).select("_id").lean() : null;
  if (!parent || !inv.id) return null;
  const stripeSubId = stripeSubscriptionIdOf(inv);
  const sub = stripeSubId ? await Subscription.findOne({ stripeSubscriptionId: stripeSubId }).select("_id").lean() : null;
  return Invoice.findOneAndUpdate(
    { stripeInvoiceId: inv.id },
    {
      $set: {
        parentId: parent._id,
        subscriptionId: sub?._id ?? null,
        number: inv.number ?? "",
        status: inv.status ?? "open",
        amountPence: inv.amount_due,
        amountPaidPence: inv.amount_paid,
        currency: inv.currency,
        billingReason: inv.billing_reason ?? "",
        hostedUrl: inv.hosted_invoice_url ?? "",
        pdfUrl: inv.invoice_pdf ?? "",
        periodStart: toDate(inv.period_start),
        periodEnd: toDate(inv.period_end),
        paidAt: toDate(inv.status_transitions?.paid_at),
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  ).lean();
}

const planName = async (code: string) => (await Plan.findOne({ code: code as PlanCode }).select("name").lean())?.name ?? "plan";

/**
 * Handle one verified Stripe event. Every handler re-reads the latest state from Stripe, so events that
 * arrive late or out of order still leave the record correct.
 */
export async function handleStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode !== "subscription") return;
      const stripeSubId = idOf(session.subscription);
      const recordId = session.client_reference_id ?? session.metadata?.subscriptionRecordId;
      if (!stripeSubId || !recordId) return;
      const record = await Subscription.findByIdAndUpdate(recordId, { $set: { stripeSubscriptionId: stripeSubId } }, { returnDocument: "after" }).lean();
      if (!record) return;
      const synced = await refreshFromStripe(stripeSubId);
      if (synced?.trialEnd) await Parent.updateOne({ _id: record.parentId }, { $set: { trialUsed: true } });
      if (synced) await billingEmails.started(record.parentId, await planName(synced.planCode), synced.status === "trialing" ? (synced.trialEnd ?? null) : null, synced.amountPence);
      return;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      await refreshFromStripe(event.data.object.id);
      return;
    }

    case "customer.subscription.deleted": {
      const synced = await refreshFromStripe(event.data.object.id);
      if (synced) {
        const unpaid = !!synced.firstFailedAt;
        await billingEmails.ended(synced.parentId, unpaid);
      }
      return;
    }

    case "customer.subscription.trial_will_end": {
      const synced = await refreshFromStripe(event.data.object.id);
      if (synced?.trialEnd && !synced.cancelAtPeriodEnd) await billingEmails.trialEnding(synced.parentId, synced.trialEnd, synced.amountPence);
      return;
    }

    case "invoice.paid":
    case "invoice.finalized":
    case "invoice.voided":
    case "invoice.marked_uncollectible": {
      const inv = event.data.object;
      await saveInvoice(inv);
      const stripeSubId = stripeSubscriptionIdOf(inv);
      if (event.type === "invoice.paid" && stripeSubId) await refreshFromStripe(stripeSubId);
      return;
    }

    case "invoice.payment_failed": {
      const inv = event.data.object;
      await saveInvoice(inv);
      const stripeSubId = stripeSubscriptionIdOf(inv);
      if (!stripeSubId) return;
      await refreshFromStripe(stripeSubId);
      const sub = await Subscription.findOne({ stripeSubscriptionId: stripeSubId });
      if (!sub) return;
      // The first failure starts the grace period; later retries keep the same dates.
      if (!sub.firstFailedAt) {
        const settings = await getBillingSettings();
        sub.firstFailedAt = new Date();
        sub.graceEndsAt = new Date(Date.now() + settings.graceDays * DAY);
        sub.remindersSent = [];
      }
      sub.lastPaymentError = "Payment failed";
      const firstEmail = !sub.remindersSent.includes("failed");
      if (firstEmail) sub.remindersSent.push("failed");
      await sub.save();
      if (firstEmail && sub.graceEndsAt) await billingEmails.paymentFailed(sub.parentId, sub.graceEndsAt, false);
      return;
    }

    case "customer.updated": {
      // A new default card (e.g. added in Stripe's portal): show it, and retry an unpaid invoice straight away.
      const customer = event.data.object;
      const previous = (event.data.previous_attributes ?? {}) as Partial<Stripe.Customer>;
      if (!previous.invoice_settings) return;
      const parent = await Parent.findOne({ stripeCustomerId: customer.id }).select("_id").lean();
      if (!parent) return;
      const sub = await Subscription.findOne({ parentId: parent._id, stripeSubscriptionId: { $ne: null } }).sort({ createdAt: -1 }).lean();
      if (!sub?.stripeSubscriptionId) return;
      await refreshFromStripe(sub.stripeSubscriptionId);
      if (sub.status === "past_due" || sub.status === "unpaid") {
        const stripe = getStripe();
        const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
        const latest = idOf(stripeSub.latest_invoice);
        if (latest) {
          await stripe.invoices.pay(latest).catch((e: Error) => console.warn("[stripe] retry after card update failed:", e.message));
        }
      }
      return;
    }

    default:
      return;
  }
}
