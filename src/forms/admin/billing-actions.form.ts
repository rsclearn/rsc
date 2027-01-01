import { z } from "zod";

const reason = z.string().trim().min(5, "A reason is required (at least 5 characters)").max(300);

export const adminCancelSchema = z.object({
  /** period_end: keep access until the paid time ends; now: stop immediately (no refund). */
  when: z.enum(["period_end", "now"]),
  reason,
});
export type AdminCancelRequest = z.output<typeof adminCancelSchema>;

export const adminRefundSchema = z.object({ reason });
export type AdminRefundRequest = z.output<typeof adminRefundSchema>;
