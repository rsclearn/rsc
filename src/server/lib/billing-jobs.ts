import "server-only";
import { Child } from "@/server/models/child.model";
import { BillingSettings } from "@/server/models/billing-settings.model";
import { Subscription } from "@/server/models/subscription.model";
import { accessStateOf, canLearn, getBillingSettings } from "./billing";
import { billingEmails } from "./billing-emails";
import { getStripe } from "./stripe";
import { env } from "./env";

const DAY = 86_400_000;

/**
 * Daily billing job (called by a scheduler, see /api/cron/billing):
 * 1. Failed payments: reminder emails on day 3 and day 6, a "paused" email when the grace days end,
 *    and cancel the subscription after the unpaid limit (30 days by default).
 * 2. Year move-up: on the admin's date, children on an active plan move up one year (Year 6 stays).
 */
export async function runBillingJobs(now = new Date()) {
  const settings = await getBillingSettings();
  const report = { reminders: 0, paused: 0, cancelled: 0, movedUp: 0 };

  const failing = await Subscription.find({ status: { $in: ["past_due", "unpaid"] }, firstFailedAt: { $ne: null } });
  for (const sub of failing) {
    const daysSince = (+now - +sub.firstFailedAt!) / DAY;
    const sent = new Set(sub.remindersSent);

    if (daysSince >= settings.unpaidCancelDays && sub.stripeSubscriptionId && env.stripeConfigured) {
      await getStripe().subscriptions.cancel(sub.stripeSubscriptionId).catch((e: Error) => console.warn("[billing job] cancel failed:", e.message));
      report.cancelled++;
      continue; // the "ended" email is sent by the subscription.deleted webhook
    }
    if (accessStateOf(sub, now) === "paused" && !sent.has("paused")) {
      await billingEmails.paused(sub.parentId);
      sent.add("paused");
      report.paused++;
    } else if (accessStateOf(sub, now) === "grace" && sub.graceEndsAt) {
      for (const [key, day] of [["day3", 3], ["day6", 6]] as const) {
        if (daysSince >= day && !sent.has(key)) {
          await billingEmails.paymentFailed(sub.parentId, sub.graceEndsAt, true);
          sent.add(key);
          report.reminders++;
          break;
        }
      }
    }
    sub.remindersSent = [...sent];
    await sub.save();
  }

  // Year move-up, once per year on (or after) the admin's date.
  const moveUp = settings.yearMoveUp;
  if (moveUp?.month && moveUp?.day) {
    const due = new Date(Date.UTC(now.getUTCFullYear(), moveUp.month - 1, moveUp.day));
    const alreadyThisYear = settings.lastYearMoveUpAt && settings.lastYearMoveUpAt >= due;
    if (now >= due && !alreadyThisYear) {
      const live = await Subscription.find({ status: { $in: ["trialing", "active", "past_due"] } }).select("childIds status graceEndsAt currentPeriodEnd").lean();
      const childIds = live.filter((s) => canLearn(accessStateOf(s, now))).flatMap((s) => s.childIds);
      const res = await Child.updateMany({ _id: { $in: childIds }, yearGroup: { $lt: 6 } }, { $inc: { yearGroup: 1 } });
      report.movedUp = res.modifiedCount;
      await BillingSettings.updateOne({ key: "global" }, { $set: { lastYearMoveUpAt: now } });
    }
  }
  return report;
}
