"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, Plus, Smile } from "lucide-react";
import { Avatar, Scribble } from "@/components/brand";
import { Badge, Button, EmptyState, ErrorState, PageSkeleton, TopicStatus } from "@/components/ui";
import { Sparkline } from "@/components/parent/shared";
import { ACCESS_STATE_LABELS, formatPence, INTERVAL_LABELS } from "@/config/billing";
import { useService } from "@/lib/hooks";
import { useApiData } from "@/lib/use-api";
import { useFamilySession } from "@/lib/auth/hooks";
import { getFamilyProgress } from "@/lib/services/progress";
import { parentBillingService } from "@/services/parent/billing/billing.service";
import { formatDate } from "@/lib/utils";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function ParentDashboard() {
  const { session } = useFamilySession();
  const billing = useApiData(parentBillingService.get);
  // TEMP: children's progress still comes from demo data until the progress module moves to the database.
  const fam = useService(getFamilyProgress);
  if (billing.loading || fam.loading) return <PageSkeleton rows={5} />;
  if (fam.error) return <ErrorState error={fam.error} onRetry={fam.reload} />;
  const kids = fam.data!;
  const parentName = session?.kind === "parent" ? session.parent.name : "";
  const sub = billing.data?.subscription && billing.data.subscription.access !== "ended" ? billing.data.subscription : null;

  return (
    <div>
      <header className="mb-10">
        <p className="text-sm font-semibold text-primary">{formatDate(new Date().toISOString())}</p>
        <h1 className="mt-1 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
          {greeting()},{" "}
          <span className="relative inline-block">
            {parentName.split(" ")[0]}
            <Scribble className="absolute -bottom-1 left-0" />
          </span>
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-slate">
          {kids.length === 0
            ? "Add your first child to get started."
            : `Here's how ${kids.map((k) => k.child.nickname).join(" and ")} ${kids.length === 1 ? "is" : "are"} getting on.`}
        </p>
      </header>

      {/* Children: open rows, not cards */}
      <section aria-labelledby="kids-h">
        <div className="flex items-end justify-between border-b-2 border-ink pb-2">
          <h2 id="kids-h" className="font-display text-2xl font-bold text-ink">
            Your children
          </h2>
          <Link href="/parent/children?add=1" className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <Plus className="size-4" aria-hidden /> Add a child
          </Link>
        </div>
        {kids.length === 0 ? (
          <EmptyState
            title="No children yet"
            body="Add a child with just a nickname, year group and avatar. They log in with a 4-digit PIN, no email needed."
            action={
              <Link href="/parent/children?add=1">
                <Button>Add a child</Button>
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {kids.map((k) => {
              const trend = k.mockTrend.map((m) => m.pct).slice(-6);
              const weak = k.weakTopics[0];
              return (
                <li key={k.child.id} className="grid gap-5 py-7 md:grid-cols-[auto_minmax(0,1.2fr)_auto_minmax(0,1fr)] md:items-center md:gap-8">
                  <div className="flex items-center gap-4 md:block">
                    <Avatar id={k.child.avatarId} size={72} ring />
                    <div className="md:hidden">
                      <p className="font-display text-2xl font-bold text-ink">{k.child.nickname}</p>
                      <p className="text-sm text-slate">Year {k.child.yearGroup}</p>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="hidden font-display text-2xl font-bold text-ink md:block">
                      {k.child.nickname}{" "}
                      <span className="text-base font-medium text-slate">
                        Year {k.child.yearGroup}
                        {k.child.goal ? ` · ${k.child.goal}` : ""}
                      </span>
                    </p>
                    {k.child.locked && (
                      <Badge tone="warning" className="mt-1">
                        Profile locked: reset PIN
                      </Badge>
                    )}
                    <p className="mt-1 text-[15px] text-ink">
                      <span className="font-semibold">Next step:</span> {k.nextStep.label}
                    </p>
                    <p className="text-sm text-slate">{k.nextStep.detail}</p>
                    {weak && (
                      <p className="mt-2 flex items-center gap-2 text-sm">
                        <TopicStatus pct={weak.pct} /> <span className="text-ink">{weak.topic.title}</span>
                      </p>
                    )}
                  </div>
                  <dl className="flex gap-8">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate">Latest</dt>
                      <dd className="font-display text-4xl font-bold text-ink tabular">{k.latest ? `${k.latest.scorePct}%` : "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate">Lessons done</dt>
                      <dd className="font-display text-4xl font-bold text-ink tabular">{k.lessonsCompleted}</dd>
                    </div>
                  </dl>
                  <div className="flex flex-col gap-2 md:items-end">
                    <Sparkline values={trend} label={`${k.child.nickname}'s mock and diagnostic scores`} />
                    <div className="flex gap-3">
                      <Link href={`/parent/progress/${k.child.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                        Full report <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Plan line */}
      <section aria-labelledby="plan-h" className="mt-12 grid gap-6 border-t border-line pt-8 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <h2 id="plan-h" className="text-xs font-semibold uppercase tracking-wide text-slate">
            Your plan
          </h2>
          {sub ? (
            <>
              <p className="mt-1 flex flex-wrap items-center gap-3 font-display text-2xl font-bold text-ink">
                {sub.planName} · {INTERVAL_LABELS[sub.interval]} <Badge tone={sub.access === "paused" ? "danger" : sub.access === "grace" ? "warning" : "success"}>{ACCESS_STATE_LABELS[sub.access]}</Badge>
              </p>
              <p className="mt-1 text-slate">
                {sub.childIds.length} {sub.childIds.length === 1 ? "child" : "children"} ·{" "}
                {sub.access === "trial" && sub.trialEnd
                  ? `free trial until ${formatDate(sub.trialEnd)}`
                  : sub.cancelAtPeriodEnd
                    ? `access ends ${formatDate(sub.currentPeriodEnd)}`
                    : sub.access === "grace"
                      ? `payment failed, update your card${sub.graceEndsAt ? ` by ${formatDate(sub.graceEndsAt)}` : ""}`
                      : sub.access === "paused"
                        ? "learning paused"
                        : `renews ${formatDate(sub.currentPeriodEnd)} for ${formatPence(sub.amountPence)}`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-lg text-ink">No plan yet. Choose the Single plan for one child or the Family plan for the whole family.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={sub ? "/parent/billing" : "/parent/plan"}>
            <Button variant={sub ? "outline" : "primary"}>{sub ? "Manage plan" : "Choose a plan"}</Button>
          </Link>
          <Link href="/who-is-learning">
            <Button variant="secondary">
              <Smile className="size-4" aria-hidden /> Open child view
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
