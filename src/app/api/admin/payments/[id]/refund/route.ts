import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { adminRefundSchema } from "@/forms/admin/billing-actions.form";
import { Invoice } from "@/server/models/invoice.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, handle, notFound, ok, readBody } from "@/server/lib/http";
import { getStripe, idOf, stripeErrorToApp } from "@/server/lib/stripe";

type Ctx = { params: Promise<{ id: string }> };

/** Refund what is left of a paid invoice (full refund). A reason is required. Access is not changed. */
export const POST = handle(async (req: NextRequest, ctx: Ctx) => {
  const { adminId } = await requireAdmin();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Payment not found.");
  const { reason } = await readBody(req, adminRefundSchema);
  const invoice = await Invoice.findById(id);
  if (!invoice) throw notFound("Payment not found.");
  const remaining = invoice.amountPaidPence - invoice.amountRefundedPence;
  if (invoice.status !== "paid" || remaining <= 0) throw new AppError(409, "nothing_to_refund", "There is nothing left to refund on this payment.");

  const stripe = getStripe();
  try {
    const payments = await stripe.invoicePayments.list({ invoice: invoice.stripeInvoiceId, limit: 10 });
    const paymentIntent = payments.data.map((p) => idOf(p.payment?.payment_intent ?? null)).find(Boolean);
    if (!paymentIntent) throw new AppError(409, "no_payment", "No card payment was found for this invoice.");
    await stripe.refunds.create(
      { payment_intent: paymentIntent, amount: remaining, reason: "requested_by_customer", metadata: { adminId, reason, invoiceId: invoice._id.toString() } },
      { idempotencyKey: `rsc-refund-${invoice._id.toString()}-${invoice.amountRefundedPence}` },
    );
    invoice.amountRefundedPence += remaining;
    await invoice.save();
    console.info(`[admin] invoice ${id} refunded ${remaining}p by ${adminId}: ${reason}`);
    return ok({ refundedPence: remaining });
  } catch (error) {
    if (error instanceof AppError) throw error;
    stripeErrorToApp(error);
  }
});
