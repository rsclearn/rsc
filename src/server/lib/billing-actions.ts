import "server-only";
import type { Types } from "mongoose";
import { Child } from "@/server/models/child.model";
import { Plan } from "@/server/models/plan.model";
import type { PlanChoiceRequest } from "@/forms/parent/billing.form";
import { AppError, fieldConflict } from "./http";

/** The chosen children must be this parent's and fit the plan's limit. */
export async function assertChildrenFit(parentId: Types.ObjectId | string, choice: PlanChoiceRequest) {
  const plan = await Plan.findOne({ code: choice.planCode, active: true }).select("childLimit name").lean();
  if (!plan) throw new AppError(400, "plan_unavailable", "This plan is not available.");
  if (choice.childIds.length > plan.childLimit) {
    throw fieldConflict("childIds", `The ${plan.name} covers up to ${plan.childLimit} ${plan.childLimit === 1 ? "child" : "children"}.`);
  }
  const owned = await Child.countDocuments({ _id: { $in: choice.childIds }, parentId });
  if (owned !== choice.childIds.length) throw fieldConflict("childIds", "Choose your own children.");
  return plan;
}

/** Plan rank for upgrade/downgrade decisions (Family > Single). */
export const planRank = (code: string) => (code === "family" ? 2 : 1);
