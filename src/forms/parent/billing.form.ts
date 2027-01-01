import { z } from "zod";
import { BILLING_INTERVALS, PLAN_CODES } from "@/config/billing";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid child");

/** Choose a plan (new subscription) or change the current one. */
export const planChoiceSchema = z
  .object({
    planCode: z.enum(PLAN_CODES, { error: "Choose a plan" }),
    interval: z.enum(BILLING_INTERVALS, { error: "Choose monthly or yearly" }),
    childIds: z.array(objectId).min(1, "Choose at least one child").max(10),
  })
  .refine((v) => new Set(v.childIds).size === v.childIds.length, { message: "Each child only once", path: ["childIds"] })
  .refine((v) => v.planCode !== "single" || v.childIds.length === 1, { message: "The Single plan is for one child", path: ["childIds"] });
export type PlanChoiceRequest = z.output<typeof planChoiceSchema>;
