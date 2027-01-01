import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { lessonProgressSchema } from "@/forms/learner/lesson-progress.form";
import { Lesson } from "@/server/models/lesson.model";
import { LessonProgress } from "@/server/models/lesson-progress.model";
import { requireChild } from "@/server/lib/guards";
import { handle, notFound, ok, readBody } from "@/server/lib/http";
import { assertOwnYear, isWatched, requireLearning, toProgressDto, visibleLessonFilter } from "@/server/lib/learner";
import { Course } from "@/server/models/course.model";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Save how far the child is. Called every few seconds while the video plays, on pause and at the end.
 * A lesson is done when the video ends, when about 90% has been watched, or when the child marks it
 * done. Once done it stays done.
 */
export const POST = handle(async (req: NextRequest, ctx: Ctx) => {
  const { childId } = await requireChild();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Lesson not found.");
  const body = await readBody(req, lessonProgressSchema);
  const access = await requireLearning(childId);
  const lesson = await Lesson.findOne({ _id: id, ...visibleLessonFilter() }).select("courseId").lean();
  if (!lesson) throw notFound("Lesson not found.");
  const course = await Course.findById(lesson.courseId).select("yearGroup").lean();
  if (!course) throw notFound("Lesson not found.");
  assertOwnYear(course.yearGroup, access.yearGroup);

  const existing = await LessonProgress.findOne({ childId, lessonId: lesson._id }).lean();
  const durationSec = Math.max(body.durationSec, existing?.durationSec ?? 0);
  const positionSec = durationSec ? Math.min(body.positionSec, durationSec) : body.positionSec;
  const watchedSec = Math.max(existing?.watchedSec ?? 0, positionSec);
  const nowDone = !existing?.completed && (body.ended || body.completed || isWatched(watchedSec, durationSec));
  const now = new Date();

  const saved = await LessonProgress.findOneAndUpdate(
    { childId, lessonId: lesson._id },
    {
      $set: {
        courseId: lesson.courseId,
        positionSec: body.ended ? 0 : positionSec,
        watchedSec: body.ended || body.completed ? Math.max(watchedSec, durationSec) : watchedSec,
        durationSec,
        lastSeenAt: now,
        ...(nowDone ? { completed: true, completedAt: now } : {}),
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  ).lean();
  return ok({ progress: toProgressDto(saved), justCompleted: !!nowDone });
});
