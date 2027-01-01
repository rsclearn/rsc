import { Parent } from "@/server/models/parent.model";
import { Plan } from "@/server/models/plan.model";
import { Subscription } from "@/server/models/subscription.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { accessStateOf } from "@/server/lib/billing";
import type { AdminSubscriptionRowDto } from "@/services/admin/billing/billing.types";

/** Every subscription that got past checkout, newest first. */
export const GET = handle(async () => {
  await requireAdmin();
  const [subs, plans] = await Promise.all([
    Subscription.find({ status: { $nin: ["incomplete", "incomplete_expired"] } }).sort({ createdAt: -1 }).limit(1000).lean(),
    Plan.find().select("code name").lean(),
  ]);
  const parents = await Parent.find({ _id: { $in: subs.map((s) => s.parentId) } }).select("name email").lean();
  const parentById = new Map(parents.map((p) => [p._id.toString(), p]));
  const planName = new Map(plans.map((p) => [p.code, p.name]));
  const rows: AdminSubscriptionRowDto[] = subs.map((s) => ({
    id: s._id.toString(),
    parentId: s.parentId.toString(),
    parentName: parentById.get(s.parentId.toString())?.name ?? "Unknown",
    parentEmail: parentById.get(s.parentId.toString())?.email ?? "",
    planCode: s.planCode as AdminSubscriptionRowDto["planCode"],
    planName: planName.get(s.planCode) ?? s.planCode,
    interval: s.interval as AdminSubscriptionRowDto["interval"],
    status: s.status as AdminSubscriptionRowDto["status"],
    access: accessStateOf(s),
    amountPence: s.amountPence,
    childCount: s.childIds.length,
    trialEnd: s.trialEnd?.toISOString(),
    currentPeriodEnd: s.currentPeriodEnd?.toISOString(),
    cancelAtPeriodEnd: s.cancelAtPeriodEnd,
    graceEndsAt: s.graceEndsAt?.toISOString(),
    createdAt: s.createdAt.toISOString(),
  }));
  return ok({ subscriptions: rows });
});
