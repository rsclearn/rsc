import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { BILLING_INTERVALS, PLAN_CODES, SUBSCRIPTION_STATUSES } from "@/config/billing";

/**
 * A family's subscription, kept in step with Stripe by the webhook. Stripe is the source of truth for
 * payments; this record is what the app reads to decide access.
 */
const subscriptionSchema = new Schema(
  {
    parentId: { type: Schema.Types.ObjectId, ref: "Parent", required: true, index: true },
    planCode: { type: String, enum: PLAN_CODES, required: true },
    interval: { type: String, enum: BILLING_INTERVALS, required: true },
    /** Children this subscription covers (each opens only their own year group). */
    childIds: { type: [Schema.Types.ObjectId], ref: "Child", default: [] },

    stripeCustomerId: { type: String, required: true },
    stripeSubscriptionId: { type: String, default: null, index: true, sparse: true },
    stripeCheckoutSessionId: { type: String, default: null },
    /** The Stripe price the family is paying (may be an older price; see price approval). */
    stripePriceId: { type: String, default: null },
    amountPence: { type: Number, default: 0 },

    status: { type: String, enum: SUBSCRIPTION_STATUSES, default: "incomplete" },
    trialEnd: { type: Date, default: null },
    currentPeriodEnd: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    canceledAt: { type: Date, default: null },

    /** Set on the first failed payment: access continues until then, then pauses. */
    graceEndsAt: { type: Date, default: null },
    firstFailedAt: { type: Date, default: null },
    lastPaymentError: { type: String, default: null },
    /** Reminder emails already sent for the current failure (e.g. "failed", "day3", "day6", "paused"). */
    remindersSent: { type: [String], default: [] },

    /** Change that starts at the next renewal (downgrade, monthly/yearly switch). */
    pendingChange: {
      type: new Schema(
        {
          planCode: { type: String, enum: PLAN_CODES },
          interval: { type: String, enum: BILLING_INTERVALS },
          childIds: { type: [Schema.Types.ObjectId], default: [] },
          effectiveAt: { type: Date },
        },
        { _id: false },
      ),
      default: null,
    },

    card: {
      type: new Schema({ brand: String, last4: String, expMonth: Number, expYear: Number }, { _id: false }),
      default: null,
    },
  },
  { timestamps: true },
);

subscriptionSchema.index({ parentId: 1, createdAt: -1 });

export type SubscriptionRecord = InferSchemaType<typeof subscriptionSchema>;
export const Subscription =
  (models.Subscription as Model<SubscriptionRecord>) || model<SubscriptionRecord>("Subscription", subscriptionSchema, "subscriptions");
