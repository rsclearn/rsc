import { requireAdmin } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { recentInvoices, toPaymentRows } from "@/server/lib/admin-billing";

/** The latest invoices (payments), newest first. */
export const GET = handle(async () => {
  await requireAdmin();
  return ok({ payments: await toPaymentRows(await recentInvoices(1000)) });
});
