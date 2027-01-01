import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

/** Every Stripe webhook event we handled. The unique id makes sure an event is processed only once. */
const billingEventSchema = new Schema(
  {
    stripeEventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    status: { type: String, enum: ["processing", "done", "failed"], default: "processing" },
    error: { type: String, default: null },
  },
  { timestamps: true },
);

export type BillingEventRecord = InferSchemaType<typeof billingEventSchema>;
export const BillingEvent =
  (models.BillingEvent as Model<BillingEventRecord>) || model<BillingEventRecord>("BillingEvent", billingEventSchema, "billing_events");
