"use client";
/**
 * Choose a plan (new subscription) or change the current one.
 * Single: one child. Family: up to N children (admin setting). Each child learns their own year group.
 * A new plan goes to Stripe Checkout (card details, free trial once per family).
 */
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Check, Plus } from "lucide-react";
import { Avatar } from "@/components/brand";
import { Badge, Button, EmptyState, ErrorState, PageHeader, PageSkeleton, Select } from "@/components/ui";
import { YEAR_GROUPS } from "@/config/accounts";
import { childrenService } from "@/services/parent/children/children.service";
import { formatPence, INTERVAL_LABELS, type BillingInterval, type PlanCode } from "@/config/billing";
import { parentBillingService } from "@/services/parent/billing/billing.service";
import type { ParentBillingResponse } from "@/services/parent/billing/billing.types";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";
import { cn, formatDate } from "@/lib/utils";

export default function PlanPage() {
  return (
    <React.Suspense fallback={<PageSkeleton rows={6} />}>
      <PlanInner />
    </React.Suspense>
  );
}

function PlanInner() {
  const { data, error, loading, reload } = useApiData(parentBillingService.get);
  const params = useSearchParams();
  const cancelled = params.get("checkout") === "cancelled";
  React.useEffect(() => {
    if (cancelled) toast.info("Checkout cancelled. Nothing was charged.");
  }, [cancelled]);

  if (loading) return <PageSkeleton rows={6} />;
  if (error || !data) return <ErrorState error={error ?? "Could not load the plans"} onRetry={reload} />;
  return <PlanChooser data={data} onChanged={reload} />;
}

function PlanChooser({ data, onChanged }: { data: ParentBillingResponse; onChanged: () => void }) {
  const router = useRouter();
  const sub = data.subscription && data.subscription.access !== "ended" ? data.subscription : null;
  const [interval, setBillingInterval] = React.useState<BillingInterval>(sub?.interval ?? "month");
  const [planCode, setPlanCode] = React.useState<PlanCode>(sub?.planCode ?? (data.children.length > 1 ? "family" : "single"));
  const [childIds, setChildIds] = React.useState<string[]>(() => {
    const onPlan = data.children.filter((c) => c.onPlan).map((c) => c.id);
    return onPlan.length ? onPlan : data.children.slice(0, 1).map((c) => c.id);
  });
  const [busy, setBusy] = React.useState(false);

  const plan = data.plans.find((p) => p.code === planCode);
  const limit = planCode === "single" ? 1 : (plan?.childLimit ?? data.familyChildLimit);
  const price = plan?.prices[interval] ?? null;
  const samePlan = !!sub && sub.planCode === planCode && sub.interval === interval;

  /** Set a child's year group here (each child learns their own year). */
  const onYearChange = async (c: ParentBillingResponse["children"][number], yearGroup: number) => {
    try {
      await childrenService.update(c.id, { nickname: c.nickname, yearGroup: yearGroup as never, avatarId: c.avatarId as never });
      toast.success(`${c.nickname} is now in Year ${yearGroup}`);
      onChanged();
    } catch (e) {
      showFormError(e);
    }
  };

  const pickPlan = (code: PlanCode) => {
    setPlanCode(code);
    if (code === "single") setChildIds((ids) => ids.slice(0, 1));
  };
  const toggleChild = (id: string) => {
    if (planCode === "single") return setChildIds([id]);
    setChildIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length >= limit ? ids : [...ids, id]));
  };

  const submit = async () => {
    if (!childIds.length) return toast.error("Choose at least one child");
    setBusy(true);
    try {
      if (!sub) {
        window.location.assign(await parentBillingService.checkout({ planCode, interval, childIds }));
        return;
      }
      const res = await parentBillingService.change({ planCode, interval, childIds });
      toast.success(res.applied === "now" ? "Your plan has been updated" : `Your new plan starts on ${formatDate(res.effectiveAt)}`);
      router.push("/parent/billing");
    } catch (e) {
      showFormError(e);
      setBusy(false);
    }
  };

  if (!data.children.length) {
    return (
      <>
        <PageHeader title="Choose a plan" />
        <EmptyState
          title="Add your child first"
          body="Each child gets their own profile and year group. Add a child, then choose a plan."
          action={
            <Link href="/parent/children?add=1">
              <Button>
                <Plus className="size-4" aria-hidden /> Add a child
              </Button>
            </Link>
          }
        />
      </>
    );
  }

  // What happens when they press the button.
  const summary = !sub
    ? data.trialAvailable
      ? `${data.trialDays}-day free trial, then ${price !== null ? formatPence(price) : ""} a ${interval}. Nothing to pay today, and cancelling during the trial costs nothing.`
      : `${price !== null ? formatPence(price) : ""} a ${interval}, starting today.`
    : samePlan
      ? "Only the children on your plan change."
      : sub.status === "trialing"
        ? "Changes straight away. You're still in your free trial, so nothing is charged now."
        : sub.planCode === "single" && planCode === "family"
          ? "Changes straight away. You pay the difference for the rest of this period now."
          : `Starts at your next renewal${sub.currentPeriodEnd ? ` (${formatDate(sub.currentPeriodEnd)})` : ""}. Until then nothing changes.`;

  return (
    <>
      <PageHeader
        title={sub ? "Change your plan" : "Choose a plan"}
        description="Maths and English together. Each child learns the lessons for their own year group."
      />

      <div role="radiogroup" aria-label="Billing period" className="mb-6 inline-flex rounded-full bg-white p-1 shadow-[0_2px_0_0_#e3e2f1]">
        {(["month", "year"] as const).map((i) => (
          <button
            key={i}
            role="radio"
            aria-checked={interval === i}
            onClick={() => setBillingInterval(i)}
            className={cn("min-h-10 rounded-full px-5 text-sm font-semibold", interval === i ? "bg-primary text-white" : "text-ink hover:bg-primary-soft")}
          >
            {INTERVAL_LABELS[i]}
          </button>
        ))}
      </div>

      <div role="radiogroup" aria-label="Plan" className="grid gap-4 md:grid-cols-2">
        {data.plans.map((p) => {
          const on = p.code === planCode;
          const amount = p.prices[interval];
          return (
            <button
              key={p.code}
              role="radio"
              aria-checked={on}
              onClick={() => pickPlan(p.code)}
              className={cn(
                "flex flex-col rounded-[1.5rem] border-2 bg-white p-6 text-left transition-colors",
                on ? "border-primary shadow-[var(--shadow-lift)]" : "border-transparent ring-1 ring-line hover:border-primary/40",
              )}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-display text-2xl font-bold text-ink">{p.name}</span>
                {sub?.planCode === p.code && <Badge tone="primary">Your plan</Badge>}
              </span>
              <span className="text-slate">{p.tagline}</span>
              <span className="mt-4 font-display text-4xl font-extrabold text-ink tabular">
                {amount !== null ? formatPence(amount) : "—"}
                <span className="text-base font-semibold text-slate">/{interval}</span>
              </span>
              <ul className="mt-4 flex flex-col gap-2 text-sm text-ink">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-mint-text" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <section aria-labelledby="kids-h" className="mt-10">
        <h2 id="kids-h" className="font-display text-xl font-bold text-ink">
          {planCode === "single" ? "Which child is this for?" : `Which children? (up to ${limit})`}
        </h2>
        <p className="text-sm text-slate">
          {planCode === "single" ? "The Single plan covers one child. To add another child, choose the Family plan." : `${childIds.length} of ${limit} chosen. Two children can be in the same year group.`}
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.children.map((c) => {
            const on = childIds.includes(c.id);
            const full = !on && planCode === "family" && childIds.length >= limit;
            // A child already on a live plan keeps their year (only support changes it).
            const yearLocked = c.onPlan && !!sub;
            return (
              <li key={c.id} className={cn("rounded-2xl border-2 bg-white p-3", on ? "border-primary" : "border-transparent ring-1 ring-line", full && "opacity-40")}>
                <button
                  role={planCode === "single" ? "radio" : "checkbox"}
                  aria-checked={on}
                  disabled={full}
                  onClick={() => toggleChild(c.id)}
                  className="flex w-full items-center gap-3 text-left"
                >
                  <Avatar id={c.avatarId as never} size={44} />
                  <span className="flex-1 font-semibold text-ink">{c.nickname}</span>
                  {on && <Check className="size-5 text-primary" aria-hidden />}
                </button>
                <label className="mt-2 flex items-center gap-2 text-sm text-slate">
                  <span className="shrink-0">Year group</span>
                  {yearLocked ? (
                    <span className="font-semibold text-ink">Year {c.yearGroup}</span>
                  ) : (
                    <Select
                      aria-label={`${c.nickname}'s year group`}
                      value={c.yearGroup}
                      onChange={(e) => onYearChange(c, Number(e.target.value))}
                      className="h-9 text-sm"
                    >
                      {YEAR_GROUPS.map((y) => (
                        <option key={y} value={y}>
                          Year {y}
                        </option>
                      ))}
                    </Select>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
        {data.children.length < data.familyChildLimit && (
          <Link href="/parent/children?add=1" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <Plus className="size-4" aria-hidden /> Add another child
          </Link>
        )}
      </section>

      <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
        <p className="flex-1 text-ink">{summary}</p>
        <Button size="lg" onClick={submit} loading={busy} disabled={!data.paymentsEnabled || !childIds.length || (samePlan && !sub)}>
          {!sub ? (data.trialAvailable ? "Start free trial" : "Continue to payment") : "Confirm change"}
        </Button>
      </div>
      {!data.paymentsEnabled && <p className="mt-2 text-sm text-amber-text">Payments are being set up. Please check back soon.</p>}
      {data.yearMoveUpLabel && (
        <p className="mt-6 text-sm text-slate">Children move up a year automatically on {data.yearMoveUpLabel}, as long as your plan is active.</p>
      )}
    </>
  );
}
