import { Course } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { LessonProgress } from "@/server/models/lesson-progress.model";
import { Topic } from "@/server/models/topic.model";
import { requireChild } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { courseOutline, learnerAccess, learnerCourses, pctOf, progressFor, visibleLessonFilter } from "@/server/lib/learner";
import type { ContinueDto, LearnerHomeResponse } from "@/services/learner/courses/courses.types";

/**
 * Learner home: "Continue where you left off" and the child's courses (their own year group) with
 * their progress. Without a plan that covers the child, it returns the reason instead.
 * Continue = the last lesson started and not finished; otherwise the next lesson not done in the
 * course touched most recently; otherwise the first lesson of the child's own year.
 */
export const GET = handle(async () => {
  const { childId } = await requireChild();
  const access = await learnerAccess(childId);
  const { child } = access;
  const accessDto = { allowed: access.allowed, state: access.state, message: access.message };
  if (!access.allowed) {
    const locked: LearnerHomeResponse = { child: { nickname: child.nickname, yearGroup: child.yearGroup }, access: accessDto, courses: [] };
    return ok(locked);
  }
  const courses = await learnerCourses(childId, child.yearGroup);
  const ownCourseIds = new Set(courses.map((c) => c.id));

  let cont: ContinueDto | undefined;
  const recent = await LessonProgress.find({ childId }).sort({ lastSeenAt: -1 }).limit(20).lean();
  const visible = visibleLessonFilter();

  for (const p of recent.filter((r) => !r.completed)) {
    const lesson = await Lesson.findOne({ _id: p.lessonId, ...visible }).select("title courseId topicId").lean();
    // Only lessons from the child's own year group (they may have moved up a year).
    if (!lesson || !ownCourseIds.has(String(lesson.courseId))) continue;
    cont = await describe(lesson, true, pctOf(p));
    break;
  }
  if (!cont) {
    const recentOwn = recent.find((r) => ownCourseIds.has(String(r.courseId)));
    const courseId = recentOwn?.courseId?.toString() ?? courses[0]?.id;
    if (courseId) {
      const { ordered } = await courseOutline(courseId);
      const progress = await progressFor(childId, ordered.map((l) => l.id));
      const next = ordered.find((l) => !progress.get(l.id)?.completed);
      if (next) {
        const lesson = await Lesson.findById(next.id).select("title courseId topicId").lean();
        if (lesson) cont = await describe(lesson, !!progress.get(next.id), pctOf(progress.get(next.id)));
      }
    }
  }

  const body: LearnerHomeResponse = { child: { nickname: child.nickname, yearGroup: child.yearGroup }, access: accessDto, continue: cont, courses };
  return ok(body);
});

async function describe(
  lesson: { _id: { toString(): string }; title: string; courseId: unknown; topicId: unknown },
  started: boolean,
  pct: number,
): Promise<ContinueDto> {
  const [course, topic] = await Promise.all([
    Course.findById(lesson.courseId).select("title").lean(),
    Topic.findById(lesson.topicId).select("title").lean(),
  ]);
  return {
    lessonId: lesson._id.toString(),
    lessonTitle: lesson.title,
    courseId: String(lesson.courseId),
    courseTitle: course?.title ?? "",
    topicTitle: topic?.title ?? "",
    started,
    pct,
  };
}
