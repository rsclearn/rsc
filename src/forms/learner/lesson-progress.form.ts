import { z } from "zod";

/** Sent by the video player every few seconds, when paused and when the video ends. */
export const lessonProgressSchema = z.object({
  positionSec: z.number().min(0).max(6 * 60 * 60),
  durationSec: z.number().min(0).max(6 * 60 * 60),
  /** The video reached its end. */
  ended: z.boolean().optional(),
  /** The child pressed "Mark as done". */
  completed: z.boolean().optional(),
});
export type LessonProgressRequest = z.output<typeof lessonProgressSchema>;
