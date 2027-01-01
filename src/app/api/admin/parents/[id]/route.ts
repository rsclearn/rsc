import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import type { AdminParentDetailResponse } from "@/services/admin/accounts/accounts.types";
import { Child } from "@/server/models/child.model";
import { LoginActivity } from "@/server/models/login-activity.model";
import { Parent } from "@/server/models/parent.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, notFound, ok } from "@/server/lib/http";
import { toActivityDto, toChildDto, toConsentDto, toParentDto } from "@/server/lib/mappers";
import { Invoice } from "@/server/models/invoice.model";
import { currentSubscription } from "@/server/lib/billing";
import { toInvoiceDto, toSubscriptionDto } from "@/server/lib/billing-view";

type Ctx = { params: Promise<{ id: string }> };

/** One parent's account, children and children's login activity. */
export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Parent not found.");

  const parent = await Parent.findById(id).lean();
  if (!parent) throw notFound("Parent not found.");
  const [children, activity, sub, invoices] = await Promise.all([
    Child.find({ parentId: id }).sort({ createdAt: 1 }).lean(),
    LoginActivity.find({ parentId: id }).sort({ createdAt: -1 }).limit(20).lean(),
    currentSubscription(id),
    Invoice.find({ parentId: id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  return ok<AdminParentDetailResponse>({
    parent: toParentDto(parent),
    consent: toConsentDto(parent),
    children: children.map(toChildDto),
    activity: activity.map(toActivityDto),
    billing: {
      subscriptionId: sub?._id.toString() ?? null,
      subscription: sub ? await toSubscriptionDto(sub) : null,
      invoices: invoices.map(toInvoiceDto),
      stripeCustomerId: parent.stripeCustomerId ?? null,
      trialUsed: !!parent.trialUsed,
    },
  });
});
