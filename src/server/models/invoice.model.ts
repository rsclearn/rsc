import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

/** Copy of Stripe invoices (from webhooks) for the billing pages and the admin payments list. */
const invoiceSchema = new Schema(
  {
    parentId: { type: Schema.Types.ObjectId, ref: "Parent", required: true, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription", default: null },
    stripeInvoiceId: { type: String, required: true, unique: true },
    number: { type: String, default: "" },
    status: { type: String, default: "open" },
    amountPence: { type: Number, default: 0 },
    amountPaidPence: { type: Number, default: 0 },
    amountRefundedPence: { type: Number, default: 0 },
    currency: { type: String, default: "gbp" },
    billingReason: { type: String, default: "" },
    hostedUrl: { type: String, default: "" },
    pdfUrl: { type: String, default: "" },
    periodStart: { type: Date, default: null },
    periodEnd: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    stripeChargeId: { type: String, default: null },
  },
  { timestamps: true },
);

invoiceSchema.index({ createdAt: -1 });

export type InvoiceRecord = InferSchemaType<typeof invoiceSchema>;
export const Invoice = (models.Invoice as Model<InvoiceRecord>) || model<InvoiceRecord>("Invoice", invoiceSchema, "invoices");
