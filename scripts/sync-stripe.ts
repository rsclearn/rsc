/**
 * Create the plans' Stripe products and prices (any that are missing). Safe to run again.
 *   npm run billing:sync
 * Same as the admin "Sync with Stripe" button. Uses STRIPE_SECRET_KEY and MONGODB_URI from .env.local.
 */
import mongoose from "mongoose";
import { connectDB } from "@/server/db";
import { ensurePlans } from "@/server/lib/billing";
import { syncAllPlansToStripe } from "@/server/lib/stripe-sync";

async function main() {
  await connectDB();
  await ensurePlans();
  const results = await syncAllPlansToStripe();
  for (const [code, r] of Object.entries(results)) console.log(`${code}: ${r.synced ? `synced, ${r.createdPrices} new price(s)` : `skipped (${r.skipped})`}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
