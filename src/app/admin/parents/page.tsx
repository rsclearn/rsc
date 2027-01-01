"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { ErrorState, PageHeader, PageSkeleton } from "@/components/ui";
import { DataTable } from "@/components/admin/data-table";
import { AccessBadge } from "@/components/admin/billing-badges";
import { formatPence, INTERVAL_LABELS } from "@/config/billing";
import { adminAccountsService } from "@/services/admin/accounts/accounts.service";
import type { AdminParentDto as Row } from "@/services/admin/accounts/accounts.types";
import { useApiData } from "@/lib/use-api";
import { formatDate } from "@/lib/utils";

export default function ParentsPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(adminAccountsService.directory);

  const columns = React.useMemo<ColumnDef<Row, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Parent",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold">{row.original.name}</div>
            <div className="text-xs text-slate">{row.original.email}</div>
          </div>
        ),
      },
      { accessorKey: "childCount", header: "Children", cell: ({ row }) => <span className="tabular">{row.original.childCount}</span> },
      {
        id: "plan",
        header: "Plan",
        accessorFn: (r) => r.plan?.access ?? "none",
        cell: ({ row }) =>
          row.original.plan ? (
            <span className="flex flex-wrap items-center gap-2">
              {row.original.plan.planName} · {INTERVAL_LABELS[row.original.plan.interval]} <AccessBadge access={row.original.plan.access} />
            </span>
          ) : (
            <span className="text-slate">No plan</span>
          ),
      },
      { accessorKey: "paidPence", header: "Paid", cell: ({ row }) => <span className="tabular">{formatPence(row.original.paidPence)}</span> },
      { accessorKey: "createdAt", header: "Joined", cell: ({ row }) => formatDate(row.original.createdAt) },
    ],
    [],
  );

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="Parents" description="Families, their children, plans and payments. Open a family to cancel a plan, refund a payment or unlock a child." />
      <DataTable<Row>
        label="parents"
        data={data.parents}
        columns={columns}
        getRowId={(r) => r.id}
        searchText={(r) => `${r.name} ${r.email} ${r.familyCode}`}
        searchPlaceholder="Search by name, email or family code…"
        onRowClick={(r) => router.push(`/admin/parents/${r.id}`)}
        initialSort={[{ id: "createdAt", desc: true }]}
        filters={[
          {
            id: "plan",
            label: "Plan",
            options: [
              { value: "none", label: "No plan" },
              { value: "trial", label: "Free trial" },
              { value: "active", label: "Active" },
              { value: "grace", label: "Payment failed" },
              { value: "paused", label: "Paused" },
              { value: "ended", label: "Ended" },
            ],
            value: (r) => r.plan?.access ?? "none",
          },
        ]}
        mobileRow={(r) => (
          <div className="flex w-full justify-between gap-3">
            <div className="min-w-0">
              <div className="font-semibold">{r.name}</div>
              <div className="truncate text-sm text-slate">{r.email}</div>
            </div>
            <div className="text-right text-sm">{r.plan ? <AccessBadge access={r.plan.access} /> : <span className="text-slate">No plan</span>}</div>
          </div>
        )}
      />
    </>
  );
}
