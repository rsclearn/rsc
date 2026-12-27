import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { Child } from "@/server/models/child.model";
import { Course } from "@/server/models/course.model";
import { requireChild } from "@/server/lib/guards";
import { handle, notFound, ok } from "@/server/lib/http";
import { courseBasics, courseOutline, pctOf, progressFor, statusOf } from "@/server/lib/learner";
import type { LearnerCourseResponse } from "@/services/learner/courses/courses.types";

type Ctx = { params: Promise<{ id: string }> };

/** One course for the learner: strands → topics → lessons, each with the child's progress. */
export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  const { childId } = await requireChild();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Course not found.");
  const [course, child] = await Promise.all([Course.findById(id).lean(), Child.exists({ _id: childId })]);
  if (!course || !child) throw notFound("Course not found.");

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
