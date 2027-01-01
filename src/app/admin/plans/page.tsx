"use client";
/**
 * Plans & pricing: the two subscription plans (Single, Family) with their monthly and yearly prices,
 * and the billing settings (trial, grace, cancel days, year move-up date).
 *
 * Changing a price adds a new price: new subscribers pay it, existing subscribers keep their price
 * until they approve the new one on their billing page.
 */
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { RefreshCw, Save } from "lucide-react";
import { Badge, Button, ErrorState, Field, Input, PageHeader, PageSkeleton, Select, Textarea } from "@/components/ui";
import { formatPence, INTERVAL_LABELS } from "@/config/billing";
import {
  billingSettingsSchema,
  planUpdateSchema,
  type BillingSettingsFormValues,
  type BillingSettingsRequest,
  type PlanFormValues,
  type PlanUpdateRequest,
} from "@/forms/admin/billing.form";
import { adminBillingService } from "@/services/admin/billing/billing.service";
import type { AdminPlanDto, BillingSettingsDto } from "@/services/admin/billing/billing.types";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";
import { formatDate } from "@/lib/utils";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function PlansPage() {
  const { data, error, loading, reload } = useApiData(adminBillingService.plans);
  const [syncing, setSyncing] = React.useState(false);

  if (loading) return <PageSkeleton rows={8} />;
  if (error || !data) return <ErrorState error={error ?? "Could not load the plans"} onRetry={reload} />;

  const sync = async () => {
    setSyncing(true);
    try {
      const { results } = await adminBillingService.syncStripe();
      const created = Object.values(results).reduce((n, r) => n + r.createdPrices, 0);
      toast.success(created ? `Synced with Stripe: ${created} new price${created === 1 ? "" : "s"}` : "Stripe is up to date");
      reload();
    } catch (e) {
      showFormError(e);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Plans & pricing"
        description="The two subscription plans parents can choose. Maths and English are always included; each child opens their own year group."
        actions={
          <>
            <Badge tone={data.stripeConfigured ? "success" : "warning"} className="self-center">
              {data.stripeConfigured ? "Stripe connected" : "Stripe keys not set"}
            </Badge>
            <Button variant="outline" onClick={sync} loading={syncing} disabled={!data.stripeConfigured}>
              <RefreshCw className="size-4" aria-hidden /> Sync with Stripe
            </Button>
          </>
        }
      />
      <p className="mb-8 max-w-3xl rounded-[var(--radius-staff)] border-l-4 border-amber bg-amber-soft px-4 py-3 text-sm text-ink">
        <strong>Changing a price:</strong> new subscribers pay the new price straight away. Existing subscribers keep paying their current price until
        they approve the new one on their billing page (they see a banner). Old prices stay listed while anyone still pays them.
      </p>

      <div className="grid gap-10 xl:grid-cols-2">
        {data.plans.map((plan) => (
          <PlanEditor key={plan.code} plan={plan} onSaved={reload} />
        ))}
      </div>

      <SettingsForm settings={data.settings} onSaved={reload} />
    </>
  );
}

function PlanEditor({ plan, onSaved }: { plan: AdminPlanDto; onSaved: () => void }) {
  const current = (interval: "month" | "year") => plan.prices.find((p) => p.interval === interval && p.current);
  const defaults = React.useMemo<PlanFormValues>(
    () => ({
      name: plan.name,
      tagline: plan.tagline,
      features: plan.features.join("\n"),
      childLimit: plan.childLimit,
      monthlyPrice: ((current("month")?.amountPence ?? 0) / 100).toFixed(2),
      yearlyPrice: ((current("year")?.amountPence ?? 0) / 100).toFixed(2),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan],
  );
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PlanFormValues, unknown, PlanUpdateRequest>({
    resolver: zodResolver(planUpdateSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: defaults,
  });
  React.useEffect(() => reset(defaults), [defaults, reset]);

  const onSubmit = async (values: PlanUpdateRequest) => {
    try {
      const { changed, stripe } = await adminBillingService.updatePlan(plan.code, values);
      if (changed.length) {
        toast.success(`New ${changed.map((c) => INTERVAL_LABELS[c].toLowerCase()).join(" and ")} price saved`, {
          description: stripe.synced ? "Created in Stripe. Existing subscribers keep their price until they approve." : (stripe.skipped ?? ""),
        });
      } else toast.success("Plan saved");
      onSaved();
    } catch (e) {
      showFormError(e, setError);
    }
  };

  return (
    <section aria-labelledby={`plan-${plan.code}`} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
        <h2 id={`plan-${plan.code}`} className="font-display text-xl font-bold text-ink">
          {plan.name}
        </h2>
        <span className="text-sm text-slate">
          {plan.activeSubscriptions} active subscription{plan.activeSubscriptions === 1 ? "" : "s"}
        </span>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${plan.code}-name`} label="Name" error={errors.name?.message}>
            <Input {...register("name")} />
          </Field>
          <Field id={`${plan.code}-tagline`} label="Short line" hint="e.g. For up to 4 children" error={errors.tagline?.message}>
            <Input {...register("tagline")} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id={`${plan.code}-month`} label="Monthly price (£)" error={errors.monthlyPrice?.message}>
            <Input inputMode="decimal" {...register("monthlyPrice")} />
          </Field>
          <Field id={`${plan.code}-year`} label="Yearly price (£)" error={errors.yearlyPrice?.message}>
            <Input inputMode="decimal" {...register("yearlyPrice")} />
          </Field>
          <Field
            id={`${plan.code}-children`}
            label="Children"
            hint={plan.code === "single" ? "Always 1" : "Family limit (a 5th child is blocked)"}
            error={errors.childLimit?.message}
          >
            <Input type="number" min={1} max={10} readOnly={plan.code === "single"} {...register("childLimit")} />
          </Field>
        </div>
        <Field id={`${plan.code}-features`} label="Bullet points on the pricing page" hint="One per line" error={errors.features?.message}>
          <Textarea rows={4} {...register("features")} />
        </Field>
        <div>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            <Save className="size-4" aria-hidden /> Save {plan.name}
          </Button>
        </div>
      </form>

      <div>
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate">Prices</h3>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wide text-slate">
            <tr>
              <th scope="col" className="py-2 pr-3">Billing</th>
              <th scope="col" className="py-2 pr-3">Price</th>
              <th scope="col" className="py-2 pr-3">Status</th>
              <th scope="col" className="py-2 pr-3">Stripe</th>
              <th scope="col" className="py-2 text-right">Paying it</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {plan.prices.map((p) => (
              <tr key={p.id}>
                <td className="py-2 pr-3">{INTERVAL_LABELS[p.interval]}</td>
                <td className="py-2 pr-3 font-semibold tabular">{formatPence(p.amountPence)}</td>
                <td className="py-2 pr-3">
                  {p.current ? <Badge tone="success">Current</Badge> : <Badge>Old · since {formatDate(p.createdAt)}</Badge>}
                </td>
                <td className="py-2 pr-3">{p.stripePriceId ? <Badge tone="info">Synced</Badge> : <Badge tone="warning">Not in Stripe</Badge>}</td>
                <td className="py-2 text-right tabular">{p.subscribers}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SettingsForm({ settings, onSaved }: { settings: BillingSettingsDto; onSaved: () => void }) {
  const defaults = React.useMemo<BillingSettingsFormValues>(
    () => ({
      trialDays: settings.trialDays,
      graceDays: settings.graceDays,
      unpaidCancelDays: settings.unpaidCancelDays,
      moveUpMonth: settings.yearMoveUp ? String(settings.yearMoveUp.month) : "",
      moveUpDay: settings.yearMoveUp ? String(settings.yearMoveUp.day) : "",
    }),
    [settings],
  );
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<BillingSettingsFormValues, unknown, BillingSettingsRequest>({
    resolver: zodResolver(billingSettingsSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: defaults,
  });
  React.useEffect(() => reset(defaults), [defaults, reset]);

  const onSubmit = async (values: BillingSettingsRequest) => {
    try {
      await adminBillingService.updateSettings(values);
      toast.success("Billing settings saved");
      onSaved();
    } catch (e) {
      showFormError(e, setError);
    }
  };

  return (
    <section aria-labelledby="billing-settings" className="mt-14 max-w-4xl">
      <div className="mb-4 border-b border-line pb-2">
        <h2 id="billing-settings" className="font-display text-xl font-bold text-ink">
          Billing settings
        </h2>
        <p className="text-sm text-slate">Apply to new trials and new payment problems.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="trialDays" label="Free trial (days)" hint="Once per parent account" error={errors.trialDays?.message}>
            <Input type="number" min={0} max={60} {...register("trialDays")} />
          </Field>
          <Field id="graceDays" label="Grace after a failed payment (days)" hint="Access continues, with reminder emails" error={errors.graceDays?.message}>
            <Input type="number" min={0} max={30} {...register("graceDays")} />
          </Field>
          <Field id="unpaidCancelDays" label="Cancel after unpaid (days)" hint="Access is paused before this" error={errors.unpaidCancelDays?.message}>
            <Input type="number" min={1} max={90} {...register("unpaidCancelDays")} />
          </Field>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold text-ink">Children move up a year on</legend>
          <p className="text-[13px] text-slate">Only while their plan is active. Leave empty until the date is decided.</p>
          <div className="grid max-w-md grid-cols-2 gap-3">
            <Field id="moveUpDay" label="Day" error={errors.moveUpDay?.message}>
              <Select {...register("moveUpDay")}>
                <option value="">Not set</option>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i + 1} value={String(i + 1)}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="moveUpMonth" label="Month" error={errors.moveUpMonth?.message}>
              <Select {...register("moveUpMonth")}>
                <option value="">Not set</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={String(i + 1)}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </fieldset>
        <div>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            <Save className="size-4" aria-hidden /> Save settings
          </Button>
        </div>
      </form>
    </section>
  );
}
