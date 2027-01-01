import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { BILLING_INTERVALS, CURRENCY, PLAN_CODES } from "@/config/billing";

/**
 * One price of a plan. When an admin changes a price, the old one stays (current: false) because
 * existing subscribers keep paying it until they approve the new price.
 */
const planPriceSchema = new Schema(
  {
    interval: { type: String, enum: BILLING_INTERVALS, required: true },
    amountPence: { type: Number, required: true, min: 0 },
    currency: { type: String, default: CURRENCY },
    /** Set when the price exists in Stripe. */
    stripePriceId: { type: String, default: null },
    current: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const planSchema = new Schema(
  {
    code: { type: String, enum: PLAN_CODES, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, default: "" },
    /** Bullet points on the pricing page. */
    features: { type: [String], default: [] },
    /** Children the plan covers (Single 1; Family is the admin setting, 4 by default). */
    childLimit: { type: Number, required: true, min: 1, max: 10 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    stripeProductId: { type: String, default: null },
    prices: { type: [planPriceSchema], default: [] },
  },
  { timestamps: true },
);

export type PlanRecord = InferSchemaType<typeof planSchema>;
export type PlanPriceRecord = InferSchemaType<typeof planPriceSchema>;
export const Plan = (models.Plan as Model<PlanRecord>) || model<PlanRecord>("Plan", planSchema, "plans");
