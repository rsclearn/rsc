import "server-only";
import { createSign } from "node:crypto";
import { VIDEO_LINK_TTL_SECONDS } from "@/config/curriculum";
import { env } from "./env";

/**
 * Signed CloudFront links (canned policy). The bucket is private; CloudFront only serves a file when
 * the link carries a valid signature that has not expired. `key` is the path inside the media folder
 * (CloudFront's origin path is /media), e.g. "placeholder/lesson-placeholder.mp4".
 */
const cfSafe = (b64: string) => b64.replace(/\+/g, "-").replace(/=/g, "_").replace(/\//g, "~");

export function signMediaUrl(key: string, ttlSeconds = VIDEO_LINK_TTL_SECONDS) {
  const { cloudfrontDomain, keyPairId, privateKey } = env.media;
  const path = key.split("/").map(encodeURIComponent).join("/");
  const url = `https://${cloudfrontDomain}/${path}`;
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const policy = JSON.stringify({ Statement: [{ Resource: url, Condition: { DateLessThan: { "AWS:EpochTime": expires } } }] });
  const signature = cfSafe(createSign("RSA-SHA1").update(policy).sign(privateKey, "base64"));
  return {
    url: `${url}?Expires=${expires}&Signature=${signature}&Key-Pair-Id=${keyPairId}`,
    expiresAt: new Date(expires * 1000).toISOString(),
  };
}
