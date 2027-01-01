import { type NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/server/db";
import { BillingEvent } from "@/server/models/billing-event.model";
import { env } from "@/server/lib/env";
import { isDuplicateKey } from "@/server/lib/http";
import { getStripe } from "@/server/lib/stripe";
import { handleStripeEvent } from "@/server/lib/stripe-webhooks";

/**
 * Stripe webhook. Only events signed with STRIPE_WEBHOOK_SECRET are accepted. Each event id is stored
 * once, so a retried event is not processed twice. If handling fails we answer 500 and forget the
 * event, so Stripe retries it later.
 */
export async function POST(req: NextRequest) {
  if (!env.stripeConfigured || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.error("[stripe webhook] STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET not set");
    return NextResponse.json({ error: "Billing is not configured" }, { status: 503 });
  }
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature ?? "", env.stripe.webhookSecret);
  } catch (error) {
    console.warn("[stripe webhook] rejected:", (error as Error).message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  await connectDB();
  try {
    await BillingEvent.create({ stripeEventId: event.id, type: event.type });
  } catch (error) {
    if (isDuplicateKey(error)) return NextResponse.json({ received: true, duplicate: true });
    throw error;
  }

  try {
    await handleStripeEvent(event);
    await BillingEvent.updateOne({ stripeEventId: event.id }, { $set: { status: "done" } });
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(`[stripe webhook] ${event.type} ${event.id} failed`, error);
    await BillingEvent.deleteOne({ stripeEventId: event.id });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
