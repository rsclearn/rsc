/** Subscription rules shared by forms, API routes, models and the seed. See project-docs/subscriptions/. */
export const PLAN_CODES = ["single", "family"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];

export const BILLING_INTERVALS = ["month", "year"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];
export const INTERVAL_LABELS: Record<BillingInterval, string> = { month: "Monthly", year: "Yearly" };

export const CURRENCY = "gbp";

/** Stripe subscription statuses we store. */
export const SUBSCRIPTION_STATUSES = ["incomplete", "incomplete_expired", "trialing", "active", "past_due", "unpaid", "paused", "canceled"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/**
 * What a subscription means for the family right now.
 * - trial / active / grace: children can learn
 * - paused: payment failed and the grace days are over; access comes back when the card is fixed
 * - ended: cancelled and the paid time is over
 * - none: never subscribed (or checkout not finished)
 */
export const ACCESS_STATES = ["none", "trial", "active", "grace", "paused", "ended"] as const;
export type AccessState = (typeof ACCESS_STATES)[number];
export const ACCESS_STATE_LABELS: Record<AccessState, string> = {
  none: "No plan",
  trial: "Free trial",
  active: "Active",
  grace: "Payment failed",
  paused: "Paused",
  ended: "Ended",
};

/** Default admin settings (the approved build guide, 31 Dec 2026). Admins can change them. */
export const BILLING_DEFAULTS = {
  trialDays: 7,
  /** Days of access after a failed payment, with reminder emails. */
  graceDays: 7,
  /** Days unpaid before the subscription is cancelled. */
  unpaidCancelDays: 30,
  familyChildLimit: 4,
} as const;

/** The two approved plans. Prices in pence. Used only to seed an empty database. */
export const SEED_PLANS: {
  code: PlanCode;
  name: string;
  tagline: string;
  childLimit: number;
  features: string[];
  prices: Record<BillingInterval, number>;
}[] = [
  {
    code: "single",
    name: "Single plan",
    tagline: "For one child",
    childLimit: 1,
    features: ["1 child", "Maths and English for their year group", "Progress tracking", "Moves up a year automatically while your plan is active"],
    prices: { month: 1499, year: 14999 },
  },
  {
    code: "family",
    name: "Family plan",
    tagline: "For up to 4 children",
    childLimit: BILLING_DEFAULTS.familyChildLimit,
    features: [
      "Up to 4 children in one family",
      "Each child learns Maths and English for their own year group",
      "One price for the whole family",
      "Moves up a year automatically while your plan is active",
    ],
    prices: { month: 2499, year: 24999 },
  },
];

export const formatPence = (pence: number) => `£${(pence / 100).toFixed(2)}`;
