import { http, unwrap } from "@/services/http";
import type { BillingSettingsRequest, PlanUpdateRequest } from "@/forms/admin/billing.form";
import type { PlanCode } from "@/config/billing";
import type { AdminCancelRequest } from "@/forms/admin/billing-actions.form";
import type { AdminPaymentRowDto, AdminPlansResponse, AdminSubscriptionRowDto, BillingOverviewDto, BillingSettingsDto } from "./billing.types";

interface SyncResult {
  synced: boolean;
  skipped?: string;
  createdPrices: number;
}

export const adminBillingService = {
  plans: () => unwrap(http.get<{ data: AdminPlansResponse }>("/api/admin/plans")),
  updatePlan: (code: PlanCode, body: PlanUpdateRequest) =>
    unwrap(http.patch<{ data: { changed: ("month" | "year")[]; stripe: SyncResult } }>(`/api/admin/plans/${code}`, body)),
  syncStripe: () => unwrap(http.post<{ data: { results: Record<string, SyncResult> } }>("/api/admin/plans/sync")),
  overview: (days: number) => unwrap(http.get<{ data: BillingOverviewDto }>(`/api/admin/billing/overview?days=${days}`)),
  subscriptions: () => unwrap(http.get<{ data: { subscriptions: AdminSubscriptionRowDto[] } }>("/api/admin/subscriptions")).then((r) => r.subscriptions),
  cancelSubscription: (id: string, body: AdminCancelRequest) => unwrap(http.post<{ data: { cancelled: string } }>(`/api/admin/subscriptions/${id}/cancel`, body)),
  payments: () => unwrap(http.get<{ data: { payments: AdminPaymentRowDto[] } }>("/api/admin/payments")).then((r) => r.payments),
  refund: (id: string, reason: string) => unwrap(http.post<{ data: { refundedPence: number } }>(`/api/admin/payments/${id}/refund`, { reason })),
  updateSettings: (body: BillingSettingsRequest) =>
    unwrap(http.patch<{ data: { settings: BillingSettingsDto } }>("/api/admin/billing/settings", body)).then((r) => r.settings),
};
