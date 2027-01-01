import "server-only";
import { BILLING_DEFAULTS, SEED_PLANS } from "@/config/billing";
import { connectDB } from "@/server/db";
import { publicPlans } from "./billing";
import type { PublicPlansResponse } from "@/services/public/plans/plans.types";

/**
 * Plans for the public pages (pricing, home), read on the server. If the database can't be reached,
 * the approved plans are shown so the page never breaks; buying still needs the database.
 */
export async function loadPublicPlans(): Promise<PublicPlansResponse> {
  try {
    await connectDB();
    return await publicPlans();
  } catch (error) {
    console.error("[pricing] could not load plans, showing the approved defaults", error);
    return {
      plans: SEED_PLANS.map((p) => ({ code: p.code, name: p.name, tagline: p.tagline, features: p.features, childLimit: p.childLimit, prices: { ...p.prices } })),
      trialDays: BILLING_DEFAULTS.trialDays,
      yearMoveUpLabel: null,
    };
  }
}
