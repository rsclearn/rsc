import type { AccessState, BillingInterval, PlanCode, SubscriptionStatus } from "@/config/billing";
import type { PublicPlanDto } from "@/services/public/plans/plans.types";

export type BannerTone = "danger" | "warning" | "info";

/** A message shown at the top of every parent page (payment failed, trial ending, new price…). */
export interface BillingBannerDto {
  id: "payment_failed" | "paused" | "trial_ending" | "ending" | "card_expiring" | "price_update" | "no_plan";
  tone: BannerTone;
  text: string;
  action?: { label: string; href?: string; portal?: boolean };
}

export interface BillingChildDto {
  id: string;
  nickname: string;
  yearGroup: number;
  avatarId: string;
  onPlan: boolean;
}

export interface SubscriptionDto {
  planCode: PlanCode;
  planName: string;
  interval: BillingInterval;
  status: SubscriptionStatus;
  access: AccessState;
  amountPence: number;
  trialEnd?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd: boolean;
  graceEndsAt?: string;
  card?: { brand: string; last4: string; expMonth: number; expYear: number };
  childIds: string[];
  pendingChange?: { planCode: PlanCode; planName: string; interval: BillingInterval; effectiveAt?: string };
  /** A newer price exists for this plan; the family pays the old one until they approve. */
  priceUpdate?: { fromPence: number; toPence: number; interval: BillingInterval };
}

export interface InvoiceDto {
  id: string;
  number: string;
  status: string;
  amountPence: number;
  amountRefundedPence: number;
  paidAt?: string;
  createdAt: string;
  hostedUrl: string;
  pdfUrl: string;
  periodStart?: string;
  periodEnd?: string;
}

export interface ParentBillingResponse {
  plans: PublicPlanDto[];
  trialDays: number;
  /** False once the family has used their free trial. */
  trialAvailable: boolean;
  yearMoveUpLabel: string | null;
  familyChildLimit: number;
  children: BillingChildDto[];
  subscription: SubscriptionDto | null;
  invoices: InvoiceDto[];
  banners: BillingBannerDto[];
  /** False until the Stripe keys are set: plan pages show "coming soon" instead of checkout. */
  paymentsEnabled: boolean;
}
