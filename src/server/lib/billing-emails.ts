import "server-only";
import type { Types } from "mongoose";
import { formatPence } from "@/config/billing";
import { Parent } from "@/server/models/parent.model";
import { sendEmail } from "./email";
import { env } from "./env";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const date = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

function layout(title: string, paragraphs: string[], cta?: { label: string; path: string }) {
  const url = cta ? `${env.siteUrl}${cta.path}` : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4fb;font-family:Arial,Helvetica,sans-serif;color:#16163f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="font-size:14px;font-weight:bold;color:#3b38c4;letter-spacing:.04em">RSC LEARN</td></tr>
<tr><td style="padding-top:16px;font-size:22px;font-weight:bold">${esc(title)}</td></tr>
${paragraphs.map((p) => `<tr><td style="padding-top:12px;font-size:16px;line-height:1.5">${esc(p)}</td></tr>`).join("")}
${cta ? `<tr><td style="padding-top:24px"><a href="${url}" style="display:inline-block;background:#3b38c4;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:12px">${esc(cta.label)}</a></td></tr>` : ""}
<tr><td style="padding-top:28px;font-size:13px;color:#6b6b8a">Raising Successful Children Ltd</td></tr>
</table></td></tr></table></body></html>`;
  const text = [title, "", ...paragraphs, ...(cta ? ["", `${cta.label}: ${url}`] : []), "", "Raising Successful Children Ltd"].join("\n");
  return { html, text };
}

async function sendToParent(parentId: Types.ObjectId | string, subject: string, title: string, paragraphs: string[], cta?: { label: string; path: string }) {
  const parent = await Parent.findById(parentId).select("name email").lean();
  if (!parent) return false;
  const { html, text } = layout(title, [`Hi ${parent.name.split(" ")[0]},`, ...paragraphs], cta);
  return sendEmail({ to: parent.email, subject, html, text });
}

export const billingEmails = {
  started: (parentId: Types.ObjectId | string, planName: string, trialEnd: Date | null, amountPence: number) =>
    sendToParent(
      parentId,
      "Welcome to RSC Learn",
      `Your ${planName} is ready`,
      trialEnd
        ? [`Your free trial has started. Your children can start learning straight away.`, `Your first payment of ${formatPence(amountPence)} will be taken on ${date(trialEnd)}. Cancel before then and you won't be charged.`]
        : [`Thank you for subscribing. Your children can start learning straight away.`],
      { label: "Go to your account", path: "/parent" },
    ),

  trialEnding: (parentId: Types.ObjectId | string, trialEnd: Date, amountPence: number) =>
    sendToParent(parentId, "Your free trial ends soon", "Your free trial ends soon", [`Your free trial ends on ${date(trialEnd)}. Your first payment of ${formatPence(amountPence)} will be taken then.`, "Nothing to do if you'd like to continue. You can cancel any time before then and you won't be charged."], {
      label: "Manage your plan",
      path: "/parent/billing",
    }),

  paymentFailed: (parentId: Types.ObjectId | string, graceEndsAt: Date, reminder: boolean) =>
    sendToParent(
      parentId,
      reminder ? "Reminder: please update your card" : "Your payment didn't go through",
      reminder ? "Please update your card" : "Your payment didn't go through",
      [`We couldn't take your latest payment. Your children can keep learning until ${date(graceEndsAt)}.`, "Please update your card before then so their learning isn't paused."],
      { label: "Update your card", path: "/parent/billing" },
    ),

  paused: (parentId: Types.ObjectId | string) =>
    sendToParent(parentId, "Learning is paused", "Learning is paused", ["We still couldn't take your payment, so your children's learning is paused for now.", "Update your card and everything continues straight away, with all their progress saved."], {
      label: "Update your card",
      path: "/parent/billing",
    }),

  ended: (parentId: Types.ObjectId | string, unpaid: boolean) =>
    sendToParent(
      parentId,
      "Your RSC Learn plan has ended",
      "Your plan has ended",
      unpaid
        ? ["Your plan has been cancelled because the payment couldn't be taken.", "Your children's progress is saved. Choose a plan again whenever you're ready."]
        : ["Your plan has now ended. Thank you for learning with us.", "Your children's progress is saved. Choose a plan again whenever you're ready."],
      { label: "Choose a plan", path: "/parent/plan" },
    ),
};
