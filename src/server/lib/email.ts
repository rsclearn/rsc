import "server-only";
import { env } from "./env";

/**
 * Send an email through Resend. Without RESEND_API_KEY / EMAIL_FROM it logs and skips, so local
 * development never fails because email isn't configured. Never throws: a failed email must not
 * break a payment flow.
 */
export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }): Promise<boolean> {
  const { resendApiKey, from } = env.email;
  if (!resendApiKey || !from) {
    console.info(`[email] skipped (Resend not configured): "${msg.subject}" to ${msg.to}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    if (!res.ok) console.error(`[email] Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res.ok;
  } catch (error) {
    console.error("[email] send failed", error);
    return false;
  }
}
