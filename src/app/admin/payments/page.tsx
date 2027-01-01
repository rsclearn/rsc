"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { ExternalLink } from "lucide-react";
import { ErrorState, PageHeader, PageSkeleton } from "@/components/ui";
import { DataTable } from "@/components/admin/data-table";
import { PaymentStatusBadge } from "@/components/admin/billing-badges";
import { formatPence } from "@/config/billing";
import { adminBillingService } from "@/services/admin/billing/billing.service";
import type { AdminPaymentRowDto as Row } from "@/services/admin/billing/billing.types";
import { useApiData } from "@/lib/use-api";
import { formatDate } from "@/lib/utils";

const REASON: Record<string, string> = {
  subscription_create: "First payment",
  subscription_cycle: "Renewal",
  subscription_update: "Plan change",
  manual: "Manual",
};

export default function PaymentsPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(adminBillingService.payments);

  const columns = React.useMemo<ColumnDef<Row, unknown>[]>(
    () => [
      { accessorKey: "parentName", header: "Family", cell: ({ row }) => <span className="font-semibold">{row.original.parentName}</span> },
      { accessorKey: "number", header: "Invoice", cell: ({ row }) => <span className="font-mono text-xs">{row.original.number || "—"}</span> },
      { id: "reason", header: "For", accessorFn: (r) => r.billingReason, cell: ({ row }) => REASON[row.original.billingReason] ?? row.original.billingReason },
      {
        accessorKey: "amountPence",
        header: "Amount",
        cell: ({ row }) => (
          <span className="tabular">
            {formatPence(row.original.amountPence)}
            {row.original.amountRefundedPence > 0 && <span className="ml-1 text-xs text-slate">({formatPence(row.original.amountRefundedPence)} refunded)</span>}
          </span>
        ),
      },
      { id: "status", header: "Status", accessorFn: (r) => r.status, cell: ({ row }) => <PaymentStatusBadge amountPence={row.original.amountPence} status={row.original.status} refunded={row.original.amountRefundedPence > 0 && row.original.amountRefundedPence >= row.original.amountPence} /> },
      { id: "date", header: "Date", accessorFn: (r) => r.paidAt ?? r.createdAt, cell: ({ row }) => formatDate(row.original.paidAt ?? row.original.createdAt) },
      {
        id: "link",
        header: "",
        cell: ({ row }) =>
          row.original.hostedUrl ? (
            <a href={row.original.hostedUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Stripe <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ) : null,
      },
    ],
    [],
  );

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="Payments" description="Every invoice from Stripe. Open a family to refund a payment." />
      <DataTable<Row>
        label="payments"
        data={data}
        columns={columns}
        getRowId={(r) => r.id}
        searchText={(r) => `${r.parentName} ${r.number}`}
        searchPlaceholder="Search by family or invoice number…"
        onRowClick={(r) => router.push(`/admin/parents/${r.parentId}`)}
        initialSort={[{ id: "date", desc: true }]}
        emptyText="No payments yet."
        filters={[{ id: "status", label: "Status", options: [{ value: "paid", label: "Paid" }, { value: "open", label: "Unpaid" }, { value: "void", label: "Void" }], value: (r) => r.status }]}
        mobileRow={(r) => (
          <div className="flex w-full justify-between gap-3">
            <div className="min-w-0">
              <div className="font-semibold">{r.parentName}</div>
              <div className="text-sm text-slate">{formatDate(r.paidAt ?? r.createdAt)}</div>
            </div>
            <span className="font-semibold tabular">{formatPence(r.amountPence)}</span>
          </div>
        )}
      />
    </>
  );
}
