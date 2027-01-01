import { type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { billingSettingsSchema } from "@/forms/admin/billing.form";
import { BillingSettings } from "@/server/models/billing-settings.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, ok, readBody } from "@/server/lib/http";
import { getBillingSettings, toSettingsDto } from "@/server/lib/billing";

/** Change the trial, grace and cancel days and the year move-up date. */
export const PATCH = handle(async (req: NextRequest) => {
  await requireAdmin();
  const body = await readBody(req, billingSettingsSchema);
  await getBillingSettings();
  const saved = await BillingSettings.findOneAndUpdate(
    { key: "global" },
    {
      $set: {
        trialDays: body.trialDays,
        graceDays: body.graceDays,
        unpaidCancelDays: body.unpaidCancelDays,
        yearMoveUp: body.moveUpMonth === "" || body.moveUpDay === "" ? null : { month: body.moveUpMonth, day: body.moveUpDay },
      },
    },
    { returnDocument: "after" },
  ).lean();
  revalidatePath("/pricing");
  return ok({ settings: toSettingsDto(saved!) });
});
