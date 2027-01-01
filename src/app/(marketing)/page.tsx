import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { Hero } from "@/components/marketing/home/hero";
import { PathSteps, ProblemFix } from "@/components/marketing/home/story";
import { ForChildren, ForParents, MocksBand } from "@/components/marketing/home/audiences";
import { FaqTeaser, FinalCta, PricingTeaser, SafetyManifesto } from "@/components/marketing/home/closing";
import { loadPublicPlans } from "@/server/lib/public-plans";

// Plan prices come from the admin panel, so the page is built on each request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.fullName} | Online Learning for Primary-Age Children` },
  description: siteConfig.description,
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const { plans, trialDays } = await loadPublicPlans();
  return (
    <>
      <Hero />
      <ProblemFix />
      <PathSteps />
      <ForChildren />
      <ForParents />
      <MocksBand />
      <SafetyManifesto />
      <PricingTeaser plans={plans} trialDays={trialDays} />
      <FaqTeaser />
      <FinalCta />
    </>
  );
}
