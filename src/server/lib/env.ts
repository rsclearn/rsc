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
  learnerShowUnapproved: process.env.LEARNER_SHOW_UNAPPROVED === "true",
  isProduction: process.env.NODE_ENV === "production",
};
