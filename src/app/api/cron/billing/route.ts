import { type NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { connectDB } from "@/server/db";
import { env } from "@/server/lib/env";
import { runBillingJobs } from "@/server/lib/billing-jobs";

/**
 * Daily billing job. Call once a day with `Authorization: Bearer <CRON_SECRET>`
 * (e.g. a Railway cron service running `curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://www.rsclearn.com/api/cron/billing`).
 */
export async function GET(req: NextRequest) {
  const given = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  const expected = Buffer.from(env.cronSecret);
  if (!env.cronSecret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  await connectDB();
  const report = await runBillingJobs();
  return NextResponse.json({ ok: true, ...report });
}
