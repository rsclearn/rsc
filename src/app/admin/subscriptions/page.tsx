"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { ErrorState, PageHeader, PageSkeleton } from "@/components/ui";
import { DataTable } from "@/components/admin/data-table";
import { AccessBadge } from "@/components/admin/billing-badges";
import { formatPence, INTERVAL_LABELS } from "@/config/billing";
import { adminBillingService } from "@/services/admin/billing/billing.service";
import type { AdminSubscriptionRowDto as Row } from "@/services/admin/billing/billing.types";
import { useApiData } from "@/lib/use-api";
import { formatDate } from "@/lib/utils";

export default function SubscriptionsPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(adminBillingService.subscriptions);

  const columns = React.useMemo<ColumnDef<Row, unknown>[]>(
    () => [
      {
        accessorKey: "parentName",
        header: "Family",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold">{row.original.parentName}</div>
            <div className="text-xs text-slate">{row.original.parentEmail}</div>
          </div>
        ),
      },
      { id: "plan", header: "Plan", accessorFn: (r) => r.planName, cell: ({ row }) => `${row.original.planName} · ${INTERVAL_LABELS[row.original.interval]}` },
      { accessorKey: "childCount", header: "Children", cell: ({ row }) => <span className="tabular">{row.original.childCount}</span> },
      { accessorKey: "amountPence", header: "Price", cell: ({ row }) => <span className="tabular">{formatPence(row.original.amountPence)}</span> },
      { id: "access", header: "State", accessorFn: (r) => r.access, cell: ({ row }) => <AccessBadge access={row.original.access} ending={row.original.cancelAtPeriodEnd} /> },
      {
        id: "next",
        header: "Trial ends / renews",
        accessorFn: (r) => r.trialEnd ?? r.currentPeriodEnd ?? "",
        cell: ({ row }) => formatDate(row.original.access === "trial" ? row.original.trialEnd : row.original.currentPeriodEnd),
      },
      { accessorKey: "createdAt", header: "Started", cell: ({ row }) => formatDate(row.original.createdAt) },
    ],
    [],
  );

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="Subscriptions" description="Every family plan. Open a family to cancel a plan or refund a payment." />
      <DataTable<Row>
        label="subscriptions"
        data={data}
        columns={columns}
        getRowId={(r) => r.id}
        searchText={(r) => `${r.parentName} ${r.parentEmail} ${r.planName}`}
        searchPlaceholder="Search by family or email…"
        onRowClick={(r) => router.push(`/admin/parents/${r.parentId}`)}
        initialSort={[{ id: "createdAt", desc: true }]}
        emptyText="No subscriptions yet."
        filters={[
          {
            id: "state",
            label: "State",
            options: [
              { value: "trial", label: "Free trial" },
              { value: "active", label: "Active" },
              { value: "grace", label: "Payment failed" },
              { value: "paused", label: "Paused" },
              { value: "ended", label: "Ended" },
            ],
            value: (r) => r.access,
          },
          { id: "plan", label: "Plan", options: [{ value: "single", label: "Single" }, { value: "family", label: "Family" }], value: (r) => r.planCode },
        ]}
        mobileRow={(r) => (
          <div className="flex w-full justify-between gap-3">
            <div className="min-w-0">
              <div className="font-semibold">{r.parentName}</div>
              <div className="text-sm text-slate">
                {r.planName} · {formatPence(r.amountPence)}
              </div>
            </div>
            <AccessBadge access={r.access} ending={r.cancelAtPeriodEnd} />
          </div>
        )}
      />
    </>
  );
}
