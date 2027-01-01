import { requireAdmin } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { ensurePlans } from "@/server/lib/billing";
import { syncAllPlansToStripe } from "@/server/lib/stripe-sync";

/** Create any missing Stripe products and prices for the plans (e.g. after adding the Stripe keys). */
export const POST = handle(async () => {
  await requireAdmin();
  await ensurePlans();
  return ok({ results: await syncAllPlansToStripe() });
});
