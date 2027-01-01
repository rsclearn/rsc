import { requireParent } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { parentBilling } from "@/server/lib/billing-view";

/** Plans, the family's subscription, children, invoices and banners for the billing pages. */
export const GET = handle(async () => {
  const { parentId } = await requireParent();
  return ok(await parentBilling(parentId));
});
