import type { AccessState, BillingInterval, PlanCode, SubscriptionStatus } from "@/config/billing";

export interface PlanPriceDto {
  id: string;
  interval: BillingInterval;
  amountPence: number;
  current: boolean;
  /** Set once the price exists in Stripe. */
  stripePriceId: string | null;
  createdAt: string;
  /** Subscriptions still paying this price. */
  subscribers: number;
}

export interface AdminPlanDto {
  code: PlanCode;
  name: string;
  tagline: string;
  features: string[];
  childLimit: number;
  active: boolean;
  stripeProductId: string | null;
  prices: PlanPriceDto[];
  activeSubscriptions: number;
}

export interface BillingSettingsDto {
  trialDays: number;
  graceDays: number;
  unpaidCancelDays: number;
  yearMoveUp: { month: number; day: number } | null;
}

export interface AdminPlansResponse {
  plans: AdminPlanDto[];
  settings: BillingSettingsDto;
  /** True when STRIPE_SECRET_KEY is set (prices can be synced to Stripe). */
  stripeConfigured: boolean;
}

export interface AdminSubscriptionRowDto {
  id: string;
  parentId: string;
  parentName: string;
  parentEmail: string;
  planCode: PlanCode;
  planName: string;
  interval: BillingInterval;
  status: SubscriptionStatus;
  access: AccessState;
  amountPence: number;
  childCount: number;
  trialEnd?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd: boolean;
  graceEndsAt?: string;
  createdAt: string;
}

export interface AdminPaymentRowDto {
  id: string;
  parentId: string;
  parentName: string;
  number: string;
  status: string;
  amountPence: number;
  amountRefundedPence: number;
  billingReason: string;
  paidAt?: string;
  createdAt: string;
  hostedUrl: string;
  pdfUrl: string;
}

export interface BillingOverviewDto {
  days: number;
  parents: number;
  learners: number;
  signups: number;
  subscriptions: { trial: number; active: number; grace: number; paused: number; cancelling: number };
  /** Monthly recurring revenue: monthly plans + yearly plans / 12 (paying and trialing). */
  mrrPence: number;
  revenuePence: number;
  refundedPence: number;
  failedPayments: number;
  recentPayments: AdminPaymentRowDto[];
}
