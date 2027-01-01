import { http, unwrap } from "@/services/http";
import type { PlanChoiceRequest } from "@/forms/parent/billing.form";
import type { BillingBannerDto, ParentBillingResponse } from "./billing.types";

export const parentBillingService = {
  get: () => unwrap(http.get<{ data: ParentBillingResponse }>("/api/parent/billing")),
  banners: () => unwrap(http.get<{ data: { banners: BillingBannerDto[] } }>("/api/parent/billing/banners")).then((r) => r.banners),
  /** Returns Stripe Checkout's address; the browser goes there to enter the card. */
  checkout: (body: PlanChoiceRequest) => unwrap(http.post<{ data: { url: string } }>("/api/parent/billing/checkout", body)).then((r) => r.url),
  change: (body: PlanChoiceRequest) =>
    unwrap(http.post<{ data: { applied: "now" | "at_renewal"; effectiveAt?: string } }>("/api/parent/billing/change", body)),
  cancel: () => unwrap(http.post<{ data: { cancelled: boolean } }>("/api/parent/billing/cancel")),
  resume: () => unwrap(http.post<{ data: { resumed: boolean } }>("/api/parent/billing/resume")),
  /** Stripe's page for cards and invoices. */
  portal: () => unwrap(http.post<{ data: { url: string } }>("/api/parent/billing/portal")).then((r) => r.url),
  approvePrice: () => unwrap(http.post<{ data: { approved: boolean; newAmountPence?: number } }>("/api/parent/billing/price-update")),
};
