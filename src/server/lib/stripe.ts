import "server-only";
import Stripe from "stripe";
import { AppError } from "./http";
import { env } from "./env";

const globalForStripe = globalThis as unknown as { stripe?: Stripe };

/** The Stripe client (one per server process). Throws a clear 503 when the keys are not set yet. */
export function getStripe(): Stripe {
  if (!env.stripeConfigured) throw new AppError(503, "billing_not_configured", "Payments are not set up yet. Please try again later.");
  globalForStripe.stripe ??= new Stripe(env.stripe.secretKey, { appInfo: { name: "RSC Learn" } });
  return globalForStripe.stripe;
}

/** A Stripe id from a field that may be an id or an expanded object. */
export const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : (v?.id ?? null));

/** The end of the current billing period (Stripe keeps it on the subscription item). */
export function periodEndOf(sub: Stripe.Subscription): Date | null {
  const end = sub.items.data[0]?.current_period_end;
  return end ? new Date(end * 1000) : null;
}

export const toDate = (unix: number | null | undefined) => (unix ? new Date(unix * 1000) : null);

/** Turn a Stripe error into a message the parent can act on (card declined, etc.). */
export function stripeErrorToApp(error: unknown): never {
  if (error instanceof Stripe.errors.StripeCardError) {
    throw new AppError(402, "card_declined", error.message || "Your card was declined. Please try another card.");
  }
  if (error instanceof Stripe.errors.StripeError) {
    console.error("[stripe]", error.type, error.code, error.message);
    throw new AppError(502, "payment_provider_error", "The payment service had a problem. Please try again in a moment.");
  }
  throw error;
}
