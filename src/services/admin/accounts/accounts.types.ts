import type { ConsentDto, ParentDto } from "@/services/parent/account/account.types";
import type { AccessState, BillingInterval } from "@/config/billing";
import type { InvoiceDto, SubscriptionDto } from "@/services/parent/billing/billing.types";
import type { ChildDto, LoginActivityDto } from "@/services/parent/children/children.types";

export interface AdminParentDto extends ParentDto {
  childCount: number;
  /** Latest plan (none if they never subscribed). */
  plan?: { planName: string; access: AccessState; interval: BillingInterval };
  /** Total paid, minus refunds. */
  paidPence: number;
}

export interface AdminLearnerDto extends ChildDto {
  parentName: string;
  lastLoginAt?: string;
}

export interface AdminParentDetailResponse {
  parent: ParentDto;
  consent: ConsentDto;
  children: ChildDto[];
  activity: LoginActivityDto[];
  billing: {
    subscriptionId: string | null;
    subscription: SubscriptionDto | null;
    invoices: InvoiceDto[];
    stripeCustomerId: string | null;
    trialUsed: boolean;
  };
}

/** Every parent and learner, used by the admin account pages. */
export interface AdminDirectoryResponse {
  parents: AdminParentDto[];
  learners: AdminLearnerDto[];
}
