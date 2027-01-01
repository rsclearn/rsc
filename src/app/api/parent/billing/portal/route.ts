import { BillingSettings } from "@/server/models/billing-settings.model";
import { requireParent } from "@/server/lib/guards";
import { type NextRequest } from "next/server";
import { appOrigin, handle, ok } from "@/server/lib/http";
import { getBillingSettings } from "@/server/lib/billing";
import { ensureStripeCustomer } from "@/server/lib/subscriptions";
import { env } from "@/server/lib/env";
import { getStripe, stripeErrorToApp } from "@/server/lib/stripe";

/**
 * Stripe's secure page to add, change or remove a card and see past invoices. Plan changes and
 * cancelling stay in our app (they follow the RSC rules), so the portal only manages payment details.
 */
export const POST = handle(async (req: NextRequest) => {
  const { parentId } = await requireParent();
  const stripe = getStripe();
  try {
    const settings = await getBillingSettings();
    let configuration = settings.stripePortalConfigId ?? undefined;
    if (!configuration) {
      const config = await stripe.billingPortal.configurations.create({
        business_profile: { headline: "RSC Learn: manage your payment details" },
        features: {
          payment_method_update: { enabled: true },
          invoice_history: { enabled: true },
          customer_update: { enabled: false },
          subscription_cancel: { enabled: false },
          subscription_update: { enabled: false },
        },
      });
      configuration = config.id;
      await BillingSettings.updateOne({ key: "global" }, { $set: { stripePortalConfigId: configuration } });
    }
    const session = await stripe.billingPortal.sessions.create({
      customer: await ensureStripeCustomer(parentId),
      configuration,
      return_url: `${appOrigin(req, env.siteUrl)}/parent/billing`,
    });
    return ok({ url: session.url });
  } catch (error) {
    stripeErrorToApp(error);
  }
});
