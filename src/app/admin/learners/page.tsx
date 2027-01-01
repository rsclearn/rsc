"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { Badge, Button, ErrorState, PageHeader, PageSkeleton } from "@/components/ui";
import { Avatar } from "@/components/brand";
import { DataTable } from "@/components/admin/data-table";
import { ReasonDialog } from "@/components/admin/common";
import { adminAccountsService } from "@/services/admin/accounts/accounts.service";
import type { AdminLearnerDto as Row } from "@/services/admin/accounts/accounts.types";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";
import { formatDate, formatDateTime } from "@/lib/utils";

export default function LearnersPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(adminAccountsService.directory);
  const [unlock, setUnlock] = React.useState<Row | null>(null);

  const columns = React.useMemo<ColumnDef<Row, unknown>[]>(
    () => [
      {
        accessorKey: "nickname",
        header: "Learner",
        cell: ({ row }) => (
          <span className="flex items-center gap-2.5">
            <Avatar id={row.original.avatarId} size={32} />
            <span className="font-semibold">{row.original.nickname}</span>
          </span>
        ),
      },
      { accessorKey: "yearGroup", header: "Year", cell: ({ row }) => `Year ${row.original.yearGroup}` },
      { accessorKey: "parentName", header: "Parent" },
      {
        id: "pin",
        header: "PIN",
        accessorFn: (r) => (r.locked ? "locked" : "ok"),
        cell: ({ row }) =>
          row.original.locked ? (
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                setUnlock(row.original);
              }}
            >
              <KeyRound className="size-3.5" aria-hidden /> Unlock
            </Button>
          ) : (
            <Badge tone="success">OK</Badge>
          ),
      },
      { id: "last", header: "Last login", accessorFn: (r) => r.lastLoginAt ?? "", cell: ({ row }) => (row.original.lastLoginAt ? formatDateTime(row.original.lastLoginAt) : "Never") },
      { accessorKey: "createdAt", header: "Added", cell: ({ row }) => formatDate(row.original.createdAt) },
    ],
    [],
  );

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="Learners" description="Children only have a nickname, year group and avatar. No surnames, schools, photos or emails are stored." />
      <DataTable<Row>
        label="learners"
        data={data.learners}
        columns={columns}
        getRowId={(r) => r.id}
        searchText={(r) => `${r.nickname} ${r.parentName}`}
        searchPlaceholder="Search by nickname or parent…"
        onRowClick={(r) => router.push(`/admin/parents/${r.parentId}`)}
        initialSort={[{ id: "createdAt", desc: true }]}
        filters={[
          { id: "year", label: "Year", options: [1, 2, 3, 4, 5, 6].map((y) => ({ value: String(y), label: `Year ${y}` })), value: (r) => String(r.yearGroup) },
          { id: "pin", label: "PIN", options: [{ value: "locked", label: "Locked" }, { value: "ok", label: "OK" }], value: (r) => (r.locked ? "locked" : "ok") },
        ]}
        mobileRow={(r) => (
          <div className="flex w-full items-center justify-between gap-3">
            <span className="flex items-center gap-2.5">
              <Avatar id={r.avatarId} size={32} />
              <span>
                <span className="block font-semibold">{r.nickname}</span>
                <span className="text-sm text-slate">Year {r.yearGroup} · {r.parentName}</span>
              </span>
            </span>
            {r.locked && <Badge tone="warning">Locked</Badge>}
          </div>
        )}
      />
      <ReasonDialog
        open={!!unlock}
        onOpenChange={(v) => !v && setUnlock(null)}
        title={`Unlock ${unlock?.nickname}'s profile?`}
        confirmLabel="Unlock"
        onConfirm={async (reason) => {
          try {
            await adminAccountsService.unlockLearner(unlock!.id, { reason });
            toast.success("Profile unlocked");
            reload();
          } catch (e) {
            showFormError(e);
            throw e;
          }
        }}
      />
    </>
  );
}
