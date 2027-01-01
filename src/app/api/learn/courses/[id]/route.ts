import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { Course } from "@/server/models/course.model";
import { requireChild } from "@/server/lib/guards";
import { handle, notFound, ok } from "@/server/lib/http";
import { assertOwnYear, courseBasics, courseOutline, pctOf, progressFor, requireLearning, statusOf } from "@/server/lib/learner";
import type { LearnerCourseResponse } from "@/services/learner/courses/courses.types";

type Ctx = { params: Promise<{ id: string }> };

/** One course for the learner: strands → topics → lessons, each with the child's progress. */
export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  const { childId } = await requireChild();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Course not found.");
  const access = await requireLearning(childId);
  const course = await Course.findById(id).lean();
  if (!course) throw notFound("Course not found.");
  assertOwnYear(course.yearGroup, access.yearGroup);

  const { tree, ordered } = await courseOutline(course._id);
  if (!ordered.length) throw notFound("This course has no lessons yet.");
  const progress = await progressFor(childId, ordered.map((l) => l.id));
  const completed = ordered.filter((l) => progress.get(l.id)?.completed).length;
  const started = ordered.filter((l) => progress.has(l.id)).length - completed;

  const body: LearnerCourseResponse = {
    course: {
      ...courseBasics(course),
      lessonCount: ordered.length,
      completedCount: completed,
      startedCount: started,
      pct: Math.round((completed / ordered.length) * 100),
      minutes: ordered.reduce((n, l) => n + l.durationMin, 0),
    },
    nextLessonId: ordered.find((l) => !progress.get(l.id)?.completed)?.id,
    strands: tree.map((s) => ({
      id: s.id,
      title: s.title,
      topics: s.topics.map((t) => ({
        id: t.id,
        title: t.title,
        lessons: t.lessons.map((l) => ({ id: l.id, title: l.title, durationMin: l.durationMin, status: statusOf(progress.get(l.id)), pct: pctOf(progress.get(l.id)) })),
      })),
    })),
  };
  return ok(body);
});
