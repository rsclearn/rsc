import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Scribble } from "@/components/brand";
import { buttonVariants } from "@/components/ui/variants";
import { FaqList } from "@/components/marketing/faq-list";
import { JsonLd, breadcrumbLd } from "@/components/marketing/json-ld";
import { formatPence } from "@/config/billing";
import { FAQ_GROUPS } from "@/lib/marketing/faq";
import { cn } from "@/lib/utils";
import { loadPublicPlans } from "@/server/lib/public-plans";

// Prices come from the admin panel (Plans & Pricing), so the page is built on each request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Prices: Single and Family plans for Maths and English",
  description: "One plan for one child, or one price for the whole family (up to 4 children). Maths and English for each child's year group, with a free trial.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage() {
  const { plans, trialDays, yearMoveUpLabel } = await loadPublicPlans();

  return (
    <>
      <section className="pb-12 pt-10 sm:pt-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h1 className="max-w-4xl font-display text-5xl font-extrabold leading-[0.98] tracking-tight text-ink sm:text-7xl">
            One plan.{" "}
            <span className="relative inline-block text-primary">
              The whole family.
              <Scribble className="absolute -bottom-2 left-0" />
            </span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-slate">
            Maths and English together, for each child&apos;s own year group.
            {trialDays > 0 && ` Start with a ${trialDays}-day free trial: no payment until it ends, and cancelling during the trial costs nothing.`}
          </p>
        </div>
      </section>

      <section aria-labelledby="plans-title" className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <h2 id="plans-title" className="sr-only">
            Plans
          </h2>
          <ul className="grid gap-6 md:grid-cols-2">
            {plans.map((plan) => {
              const featured = plan.code === "family";
              const monthly = plan.prices.month;
              const yearly = plan.prices.year;
              const saving = monthly && yearly ? monthly * 12 - yearly : 0;
              return (
                <li
                  key={plan.code}
                  className={cn(
                    "relative flex flex-col rounded-[2rem] p-7 sm:p-9",
                    featured ? "bg-primary text-white shadow-[var(--shadow-float)]" : "bg-lavender text-ink ring-1 ring-line",
                  )}
                >
                  {featured && (
                    <span className="absolute -top-3 left-8 rounded-full bg-sun px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink">Best for siblings</span>
                  )}
                  <h3 className="font-display text-3xl font-extrabold">{plan.name}</h3>
                  <p className={cn("mt-1 text-lg", featured ? "text-white/80" : "text-slate")}>{plan.tagline}</p>

                  <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3">
                    {monthly !== null && (
                      <p>
                        <span className="font-display text-5xl font-extrabold tabular">{formatPence(monthly)}</span>
                        <span className={cn("ml-1 text-lg", featured ? "text-white/80" : "text-slate")}>/month</span>
                      </p>
                    )}
                    {yearly !== null && (
                      <p className={cn("text-lg", featured ? "text-white/90" : "text-ink")}>
                        or <span className="font-display text-2xl font-extrabold tabular">{formatPence(yearly)}</span>/year
                        {saving > 0 && <span className={cn("ml-2 text-sm font-semibold", featured ? "text-sun" : "text-mint-text")}>save {formatPence(saving)}</span>}
                      </p>
                    )}
                  </div>
                  {plan.code === "family" && (
                    <p className={cn("mt-2 text-sm", featured ? "text-white/80" : "text-slate")}>One price for the whole family, never per child.</p>
                  )}

                  <ul className="mt-6 flex flex-1 flex-col gap-3">
                    {plan.features.map((f) => (
                      <li key={f} className="flex gap-3">
                        <Check className={cn("mt-0.5 size-5 shrink-0", featured ? "text-sun" : "text-mint-text")} aria-hidden />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/signup"
                    className={cn(buttonVariants({ size: "lg", variant: featured ? "secondary" : "primary" }), "mt-8 w-full justify-center")}
                  >
                    {trialDays > 0 ? `Start your ${trialDays}-day free trial` : `Choose the ${plan.name}`}
                  </Link>
                </li>
              );
            })}
          </ul>
          {!plans.length && <p className="text-center text-slate">Plans will be announced soon.</p>}
        </div>
      </section>

      <section aria-labelledby="terms-title" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h2 id="terms-title" className="font-display text-3xl font-extrabold text-ink sm:text-4xl">
            The small print, in plain English
          </h2>
          <div className="mt-8 grid gap-10 md:grid-cols-3">
            {[
              {
                t: "Each child's own year",
                d: `Every child learns the Maths and English for their own year group.${
                  yearMoveUpLabel ? ` They move up a year automatically on ${yearMoveUpLabel}, as long as your plan is active.` : " They move up a year automatically each school year, as long as your plan is active."
                }`,
              },
              { t: "Cancelling", d: "Cancel any time. You keep access until the end of the period you have paid for. Cancel during the free trial and you pay nothing." },
              { t: "Failed payments", d: "We email you and keep access open for 7 days so you can update your card. After that, access pauses until the payment is sorted." },
            ].map((x) => (
              <div key={x.t} className="border-t-2 border-coral pt-4">
                <h3 className="font-display text-xl font-bold text-ink">{x.t}</h3>
                <p className="mt-2 text-slate">{x.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="pfaq-title" className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <h2 id="pfaq-title" className="mb-8 font-display text-3xl font-extrabold text-ink sm:text-4xl">
            Pricing questions
          </h2>
          <FaqList items={FAQ_GROUPS[0].items} size="md" />
        </div>
      </section>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Pricing", path: "/pricing" }])} />
    </>
  );
}
