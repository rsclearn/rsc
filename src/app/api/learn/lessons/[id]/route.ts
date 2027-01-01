import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { Course } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { LessonProgress } from "@/server/models/lesson-progress.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { requireChild } from "@/server/lib/guards";
import { handle, notFound, ok } from "@/server/lib/http";
import { assertOwnYear, courseOutline, requireLearning, toProgressDto, visibleLessonFilter } from "@/server/lib/learner";
import { signMediaUrl } from "@/server/lib/media";
import { PLACEHOLDER_VIDEO_KEY } from "@/config/curriculum";
import type { LearnerLessonResponse } from "@/services/learner/courses/courses.types";

type Ctx = { params: Promise<{ id: string }> };

/**
 * One lesson for the learner: the child-facing fields only (no video script, answer keys or teacher
 * notes), a short-lived signed video link, the child's progress, and the previous and next lesson.
 */
export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  const { childId } = await requireChild();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Lesson not found.");
  const access = await requireLearning(childId);
  const lesson = await Lesson.findOne({ _id: id, ...visibleLessonFilter() })
    .select("code title objectives outcomes vocabulary durationMin content videoKey courseId strandId topicId")
    .lean();
  if (!lesson) throw notFound("Lesson not found.");

  const [course, strand, topic, progress, { ordered }] = await Promise.all([
    Course.findById(lesson.courseId).select("title colour yearGroup").lean(),
    Strand.findById(lesson.strandId).select("title").lean(),
    Topic.findById(lesson.topicId).select("title").lean(),
    LessonProgress.findOne({ childId, lessonId: lesson._id }).lean(),
    courseOutline(lesson.courseId),
  ]);
  if (!course) throw notFound("Lesson not found.");
  assertOwnYear(course.yearGroup, access.yearGroup);
  const index = ordered.findIndex((l) => l.id === lesson._id.toString());
  const pick = (i: number) => (i >= 0 && i < ordered.length ? { id: ordered[i].id, title: ordered[i].title } : undefined);

  const body: LearnerLessonResponse = {
    lesson: {
      id: lesson._id.toString(),
      code: lesson.code,
      title: lesson.title,
      objectives: lesson.objectives,
      outcomes: lesson.outcomes,
      vocabulary: lesson.vocabulary,
      durationMin: lesson.durationMin,
      content: lesson.content,
      hasOwnVideo: !!lesson.videoKey && lesson.videoKey !== PLACEHOLDER_VIDEO_KEY,
    },
    course: { id: course._id.toString(), title: course.title, colour: course.colour ?? "#3b38c4" },
    strand: { title: strand?.title ?? "" },
    topic: { title: topic?.title ?? "" },
    video: signMediaUrl(lesson.videoKey || PLACEHOLDER_VIDEO_KEY),
    progress: toProgressDto(progress),
    position: { index: index + 1, total: ordered.length },
    prev: pick(index - 1),
    next: pick(index + 1),
  };
  return ok(body);
});
