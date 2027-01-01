import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { BILLING_DEFAULTS } from "@/config/billing";

/** Subscription settings admins can change. One document (key "global"). */
const billingSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    trialDays: { type: Number, default: BILLING_DEFAULTS.trialDays, min: 0, max: 60 },
    graceDays: { type: Number, default: BILLING_DEFAULTS.graceDays, min: 0, max: 30 },
    unpaidCancelDays: { type: Number, default: BILLING_DEFAULTS.unpaidCancelDays, min: 1, max: 90 },
    /** Day children move up a year (while their plan is active). Not decided yet: null. */
    yearMoveUp: {
      type: new Schema({ month: { type: Number, min: 1, max: 12 }, day: { type: Number, min: 1, max: 31 } }, { _id: false }),
      default: null,
    },
    /** Last time children were moved up a year (so it runs once per year). */
    lastYearMoveUpAt: { type: Date, default: null },
    /** Stripe customer-portal configuration used for "manage card" (created on first use). */
    stripePortalConfigId: { type: String, default: null },
  },
  { timestamps: true },
);

export type BillingSettingsRecord = InferSchemaType<typeof billingSettingsSchema>;
export const BillingSettings =
  (models.BillingSettings as Model<BillingSettingsRecord>) ||
  model<BillingSettingsRecord>("BillingSettings", billingSettingsSchema, "billing_settings");
