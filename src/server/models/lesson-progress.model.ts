import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

/** How far a child is with one lesson. One record per child and lesson. */
const lessonProgressSchema = new Schema(
  {
    childId: { type: Schema.Types.ObjectId, ref: "Child", required: true },
    lessonId: { type: Schema.Types.ObjectId, ref: "Lesson", required: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    /** Where to resume (seconds). */
    positionSec: { type: Number, default: 0 },
    /** Furthest point reached (seconds). */
    watchedSec: { type: Number, default: 0 },
    durationSec: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

lessonProgressSchema.index({ childId: 1, lessonId: 1 }, { unique: true });
lessonProgressSchema.index({ childId: 1, courseId: 1 });
lessonProgressSchema.index({ childId: 1, lastSeenAt: -1 });

export type LessonProgressRecord = InferSchemaType<typeof lessonProgressSchema>;
export const LessonProgress =
  (models.LessonProgress as Model<LessonProgressRecord>) || model<LessonProgressRecord>("LessonProgress", lessonProgressSchema, "lesson_progress");
