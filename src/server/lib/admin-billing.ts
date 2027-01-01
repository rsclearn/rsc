import "server-only";
import type { Types } from "mongoose";
import { Invoice, type InvoiceRecord } from "@/server/models/invoice.model";
import { Parent } from "@/server/models/parent.model";
import type { AdminPaymentRowDto } from "@/services/admin/billing/billing.types";

type InvoiceDoc = InvoiceRecord & { _id: Types.ObjectId };

/** Payment rows with the parent's name, for the admin lists. */
export async function toPaymentRows(invoices: InvoiceDoc[]): Promise<AdminPaymentRowDto[]> {
  const parents = await Parent.find({ _id: { $in: invoices.map((i) => i.parentId) } }).select("name").lean();
  const name = new Map(parents.map((p) => [p._id.toString(), p.name]));
  return invoices.map((i) => ({
    id: i._id.toString(),
    parentId: i.parentId.toString(),
    parentName: name.get(i.parentId.toString()) ?? "Unknown",
    number: i.number ?? "",
    status: i.status,
    amountPence: i.amountPaidPence || i.amountPence,
    amountRefundedPence: i.amountRefundedPence ?? 0,
    billingReason: i.billingReason ?? "",
    paidAt: i.paidAt?.toISOString(),
    createdAt: i.createdAt.toISOString(),
    hostedUrl: i.hostedUrl ?? "",
    pdfUrl: i.pdfUrl ?? "",
  }));
}

export const recentInvoices = (limit: number) => Invoice.find().sort({ createdAt: -1 }).limit(limit).lean();
