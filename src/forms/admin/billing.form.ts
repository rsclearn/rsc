import { z } from "zod";

/** Pounds typed in the form (e.g. "14.99") → pence. */
const pounds = z.coerce
  .number({ error: "Enter a price" })
  .min(0.5, "At least £0.50")
  .max(9999, "Too high")
  .transform((v) => Math.round(v * 100));

export const planUpdateSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(60),
  tagline: z.string().trim().max(120).default(""),
  /** One bullet per line in the form. */
  features: z
    .union([z.array(z.string()), z.string()])
    .transform((v) => (Array.isArray(v) ? v : v.split("\n")).map((f) => f.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(160)).max(12, "Up to 12 bullet points")),
  childLimit: z.coerce.number().int("Whole number").min(1, "At least 1").max(10, "At most 10"),
  monthlyPrice: pounds,
  yearlyPrice: pounds,
});
export type PlanFormValues = z.input<typeof planUpdateSchema>;
export type PlanUpdateRequest = z.output<typeof planUpdateSchema>;

export const billingSettingsSchema = z
  .object({
    trialDays: z.coerce.number().int().min(0, "0 or more").max(60, "At most 60"),
    graceDays: z.coerce.number().int().min(0, "0 or more").max(30, "At most 30"),
    unpaidCancelDays: z.coerce.number().int().min(1, "At least 1").max(90, "At most 90"),
    /** Empty = not decided yet. */
    moveUpMonth: z.union([z.literal(""), z.coerce.number().int().min(1).max(12)]).default(""),
    moveUpDay: z.union([z.literal(""), z.coerce.number().int().min(1).max(31)]).default(""),
  })
  .refine((v) => (v.moveUpMonth === "") === (v.moveUpDay === ""), { message: "Pick both the day and the month, or neither", path: ["moveUpDay"] })
  .refine((v) => v.unpaidCancelDays > v.graceDays, { message: "Must be more than the grace days", path: ["unpaidCancelDays"] });
export type BillingSettingsFormValues = z.input<typeof billingSettingsSchema>;
export type BillingSettingsRequest = z.output<typeof billingSettingsSchema>;
