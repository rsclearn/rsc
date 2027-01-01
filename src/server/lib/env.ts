import "server-only";

/** Server settings that differ per environment. Fixed auth settings are in ./auth-constants.ts. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export const env = {
  get mongoUri() {
    return required("MONGODB_URI");
  },
  get adminSecret() {
    return required("JWT_ADMIN_SECRET");
  },
  get userSecret() {
    return required("JWT_USER_SECRET");
  },
  /** Media storage (S3 + CloudFront). Read lazily so pages that don't use video still start without them. */
  get media() {
    return {
      cloudfrontDomain: required("CLOUDFRONT_DOMAIN"),
      keyPairId: required("CLOUDFRONT_KEY_PAIR_ID"),
      privateKey: Buffer.from(required("CLOUDFRONT_PRIVATE_KEY_BASE64"), "base64").toString("utf8"),
    };
  },
  /**
   * TEMP (testing): show lessons that are not approved yet to learners. Set only in local and dev.
   * Production never sets it: children see approved lessons only.
   */
  /** Stripe (test or live keys). Read lazily: the app runs without them until billing is used. */
  get stripe() {
    return {
      secretKey: required("STRIPE_SECRET_KEY"),
      webhookSecret: required("STRIPE_WEBHOOK_SECRET"),
    };
  },
  stripeConfigured: !!process.env.STRIPE_SECRET_KEY,
  /** Public site address, used in Stripe return links and emails. */
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** Email sending (Resend). */
  email: {
    resendApiKey: process.env.RESEND_API_KEY ?? "",
    from: process.env.EMAIL_FROM ?? "",
  },
  /** Shared secret for the scheduled billing job (/api/cron/billing). */
  cronSecret: process.env.CRON_SECRET ?? "",
  learnerShowUnapproved: process.env.LEARNER_SHOW_UNAPPROVED === "true",
  isProduction: process.env.NODE_ENV === "production",
};
