import type { AdminDirectoryResponse } from "@/services/admin/accounts/accounts.types";
import { Child } from "@/server/models/child.model";
import { LoginActivity } from "@/server/models/login-activity.model";
import { Parent } from "@/server/models/parent.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { toChildDto, toParentDto } from "@/server/lib/mappers";
import { Invoice } from "@/server/models/invoice.model";
import { Plan } from "@/server/models/plan.model";
import { Subscription } from "@/server/models/subscription.model";
import { accessStateOf } from "@/server/lib/billing";

/** Every parent and learner, for the admin Parents and Learners pages. */
export const GET = handle(async () => {
  await requireAdmin();
  const [parents, children, lastLogins, subs, paid, plans] = await Promise.all([
    Parent.find().sort({ createdAt: -1 }).lean(),
    Child.find().sort({ createdAt: 1 }).lean(),
    LoginActivity.aggregate<{ _id: unknown; at: Date }>([
      { $match: { outcome: "success" } },
      { $group: { _id: "$childId", at: { $max: "$createdAt" } } },
    ]),
    Subscription.find({ status: { $nin: ["incomplete", "incomplete_expired"] } }).sort({ createdAt: -1 }).select("parentId planCode interval status graceEndsAt currentPeriodEnd").lean(),
    Invoice.aggregate<{ _id: unknown; paid: number; refunded: number }>([{ $group: { _id: "$parentId", paid: { $sum: "$amountPaidPence" }, refunded: { $sum: "$amountRefundedPence" } } }]),
    Plan.find().select("code name").lean(),
  ]);
  const latestSub = new Map<string, (typeof subs)[number]>();
  for (const s of subs) if (!latestSub.has(s.parentId.toString())) latestSub.set(s.parentId.toString(), s);
  const paidBy = new Map(paid.map((p) => [String(p._id), p.paid - p.refunded]));
  const planName = new Map(plans.map((p) => [p.code, p.name]));

  const parentName = new Map(parents.map((p) => [p._id.toString(), p.name]));
  const childCount = new Map<string, number>();
  for (const c of children) childCount.set(c.parentId.toString(), (childCount.get(c.parentId.toString()) ?? 0) + 1);
  const lastLogin = new Map(lastLogins.map((l) => [String(l._id), l.at]));

  return ok<AdminDirectoryResponse>({
    parents: parents.map((p) => {
      const sub = latestSub.get(p._id.toString());
      return {
        ...toParentDto(p),
        childCount: childCount.get(p._id.toString()) ?? 0,
        plan: sub ? { planName: planName.get(sub.planCode) ?? sub.planCode, access: accessStateOf(sub), interval: sub.interval as "month" | "year" } : undefined,
        paidPence: paidBy.get(p._id.toString()) ?? 0,
      };
    }),
    learners: children.map((c) => ({
      ...toChildDto(c),
      parentName: parentName.get(c.parentId.toString()) ?? "Unknown",
      lastLoginAt: lastLogin.get(c._id.toString())?.toISOString(),
    })),
  });
});
