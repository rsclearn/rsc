import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DrawnCircle, DrawnTick } from "@/components/brand";
import { buttonVariants } from "@/components/ui/variants";
import { cn } from "@/lib/utils";
import { formatPence } from "@/config/billing";
import type { PublicPlanDto } from "@/services/public/plans/plans.types";
import { FAQ_GROUPS } from "@/lib/marketing/faq";
import { FaqList } from "../faq-list";
import { Reveal } from "../reveal";
import { WavingMascot } from "./interactive";

const PROMISES = [
  "We only store a nickname, a year group and an animal picture.",
  "Children log in with a PIN. No child email, ever.",
  "No chat. No adverts. No leaderboards.",
  "Nothing goes live until a second teacher has checked it.",
  "Your child's learning data never goes to marketing tools.",
  "You can download or delete your family's data at any time.",
];

/** Section 8 — Typographic manifesto on cream, thin rules, hand-drawn ticks. */
export function SafetyManifesto() {
  return (
    <section aria-labelledby="safety-title" className="relative bg-cream py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.6fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-coral-text">Our promises</p>
          <h2 id="safety-title" className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">
            Safe by design, not by setting.
          </h2>
          <p className="mt-4 max-w-sm text-slate">
            Built around the UK GDPR and the ICO Children&apos;s Code. Read our{" "}
            <Link href="/privacy" className="font-semibold text-primary underline underline-offset-4">
              privacy notice
            </Link>
            .
          </p>
        </div>
        <ol className="border-t border-ink/15">
          {PROMISES.map((p, i) => (
            <Reveal as="li" key={p} delay={i * 0.04} className="flex items-start gap-4 border-b border-ink/15 py-6">
              <DrawnTick className="mt-1 size-8 shrink-0" />
              <p className="font-display text-2xl font-bold leading-snug text-ink sm:text-[1.9rem]">{p}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Section 9 — Pricing teaser: the two plans as a typographic table (prices from the admin panel). */
export function PricingTeaser({ plans, trialDays }: { plans: PublicPlanDto[]; trialDays: number }) {
  if (!plans.length) return null;
  return (
    <section aria-labelledby="pricing-teaser-title" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="pricing-teaser-title" className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            Simple prices.
          </h2>
          {trialDays > 0 && <p className="text-sm text-slate">Start with a {trialDays}-day free trial.</p>}
        </div>
        <table className="mt-10 w-full text-left">
          <caption className="sr-only">Plans and prices</caption>
          <thead>
            <tr className="border-b-2 border-ink text-xs font-bold uppercase tracking-[0.15em] text-slate">
              <th scope="col" className="py-3 pr-4">Plan</th>
              <th scope="col" className="py-3 pr-4 text-right">Monthly</th>
              <th scope="col" className="py-3 text-right">Yearly</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => {
              const featured = p.code === "family";
              return (
                <tr key={p.code} className="group border-b border-ink/15">
                  <th scope="row" className="py-5 pr-4 align-top font-normal">
                    <span className="relative inline-block font-display text-xl font-bold text-ink sm:text-2xl">
                      {p.name}
                      {featured && <DrawnCircle className="-inset-x-5 -inset-y-3 h-[calc(100%+1.5rem)] w-[calc(100%+2.5rem)]" />}
                    </span>
                    {featured && <span className="ml-3 inline-block -rotate-3 font-display text-sm font-bold italic text-coral-text">best for siblings</span>}
                    <span className="mt-1 block text-sm text-slate">{p.tagline}</span>
                  </th>
                  <td className="py-5 pr-4 text-right align-top">
                    <span className="font-display text-2xl font-extrabold text-ink tabular">{p.prices.month !== null ? formatPence(p.prices.month) : "—"}</span>
                  </td>
                  <td className="py-5 text-right align-top">
                    <span className="font-display text-2xl font-extrabold text-ink tabular">{p.prices.year !== null ? formatPence(p.prices.year) : "—"}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-5 text-sm text-slate">Maths and English for each child&apos;s own year group. The Family plan is one price for up to 4 children.</p>
        <Link href="/pricing" className="mt-8 inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
          See the plans <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/** Section 10 — FAQ teaser: two-column editorial list. */
export function FaqTeaser() {
  const items = [FAQ_GROUPS[0].items[0], FAQ_GROUPS[1].items[2], FAQ_GROUPS[2].items[0], FAQ_GROUPS[0].items[2]];
  return (
    <section aria-labelledby="faq-teaser-title" className="bg-cream py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_2fr]">
        <div>
          <h2 id="faq-teaser-title" className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            Good questions.
          </h2>
          <p className="mt-3 max-w-xs text-slate">The things parents ask us most. More on the FAQ page.</p>
          <Link href="/faq" className="mt-6 inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
            All questions <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <FaqList items={items} />
      </div>
    </section>
  );
}

/** Section 11 — Final CTA: a large statement line, mascot peeking from the edge, one strong button. */
export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="relative overflow-hidden bg-coral">
      <div className="mx-auto max-w-7xl px-5 pb-0 pt-20 sm:px-8 sm:pt-24">
        <h2 id="cta-title" className="max-w-4xl font-display text-[2.6rem] font-extrabold leading-[1] tracking-tight text-ink sm:text-7xl">
          Start with a free trial. <span className="italic">Cancel any time.</span>
        </h2>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
          <Link href="/signup" className={cn(buttonVariants({ variant: "dark", size: "lg" }), "mb-16")}>
            Get started <ArrowRight className="size-5" aria-hidden />
          </Link>
          <WavingMascot className="-mb-6 self-end" />
        </div>
      </div>
    </section>
  );
}
