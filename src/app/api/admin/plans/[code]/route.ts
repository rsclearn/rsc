import { type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { PLAN_CODES, type BillingInterval, type PlanCode } from "@/config/billing";
import { planUpdateSchema } from "@/forms/admin/billing.form";
import { Plan } from "@/server/models/plan.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, handle, notFound, ok, readBody } from "@/server/lib/http";
import { currentPrice } from "@/server/lib/billing";
import { syncPlanToStripe } from "@/server/lib/stripe-sync";

type Ctx = { params: Promise<{ code: string }> };

/**
 * Edit a plan. A changed price is added as a NEW current price: new subscribers pay it, while existing
 * subscribers keep their old price until they approve the new one (parent billing page).
 */
export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const { code } = await ctx.params;
  if (!PLAN_CODES.includes(code as PlanCode)) throw notFound("Plan not found.");
  const body = await readBody(req, planUpdateSchema);
  if (code === "single" && body.childLimit !== 1) throw new AppError(400, "single_one_child", "The Single plan is for one child.", { fields: { childLimit: "The Single plan is for one child." } });

  const plan = await Plan.findOne({ code: code as PlanCode });
  if (!plan) throw notFound("Plan not found.");
  plan.name = body.name;
  plan.tagline = body.tagline;
  plan.features = body.features;
  plan.childLimit = body.childLimit;

  const wanted: Record<BillingInterval, number> = { month: body.monthlyPrice, year: body.yearlyPrice };
  const changed: BillingInterval[] = [];
  for (const interval of ["month", "year"] as const) {
    const cur = currentPrice(plan, interval);
    if (cur && cur.amountPence === wanted[interval]) continue;
    for (const p of plan.prices) if (p.interval === interval) p.current = false;
    plan.prices.push({ interval, amountPence: wanted[interval], current: true });
    changed.push(interval);
  }
  await plan.save();

  // New prices are created in Stripe straight away when Stripe is set up.
  const stripe = await syncPlanToStripe(plan.code as PlanCode);
  revalidatePath("/pricing");
  revalidatePath("/");
  return ok({ changed, stripe });
});
