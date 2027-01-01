import type { BillingInterval, PlanCode } from "@/config/billing";

/** A plan as shown on the pricing page and the "choose a plan" page. */
export interface PublicPlanDto {
  code: PlanCode;
  name: string;
  tagline: string;
  features: string[];
  childLimit: number;
  prices: Record<BillingInterval, number | null>;
}

export interface PublicPlansResponse {
  plans: PublicPlanDto[];
  trialDays: number;
  /** Whether children move up a year automatically (date set by admin), e.g. "1 September". */
  yearMoveUpLabel: string | null;
}
