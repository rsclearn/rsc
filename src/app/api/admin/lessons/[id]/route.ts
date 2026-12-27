import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { lessonUpdateSchema } from "@/forms/admin/course.form";
import { Course } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, fieldConflict, handle, isDuplicateKey, noContent, notFound, ok, readBody } from "@/server/lib/http";
import { nextOrder, toCourseDto, toLessonDto, toStrandDto, toTopicDto } from "@/server/lib/curriculum";
import { sanitizeRichText } from "@/server/lib/sanitize";
import { signMediaUrl } from "@/server/lib/media";
import { PLACEHOLDER_VIDEO_KEY } from "@/config/curriculum";

type Ctx = { params: Promise<{ id: string }> };

async function findLesson(ctx: Ctx) {
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Lesson not found.");
  const lesson = await Lesson.findById(id).lean();
  if (!lesson) throw notFound("Lesson not found.");
  return lesson;
}

/** The lesson with its course, strands and topics (for breadcrumbs and moving it). */
export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const lesson = await findLesson(ctx);
  const [course, strands, topics] = await Promise.all([
    Course.findById(lesson.courseId).lean(),
    Strand.find({ courseId: lesson.courseId }).sort({ order: 1 }).lean(),
    Topic.find({ courseId: lesson.courseId }).sort({ order: 1 }).lean(),
  ]);
  if (!course) throw notFound("Course not found.");
  return ok({
    lesson: toLessonDto(lesson),
    video: signMediaUrl(lesson.videoKey || PLACEHOLDER_VIDEO_KEY),
    course: toCourseDto(course),
    strands: strands.map(toStrandDto),
    topics: topics.map(toTopicDto),
  });
});

/** Edit any field. Approval is changed only through /approval. */
export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const lesson = await findLesson(ctx);
  const { topicId, ...body } = await readBody(req, lessonUpdateSchema);
  const set: Record<string, unknown> = { ...body };
  if (body.content !== undefined) set.content = sanitizeRichText(body.content);
  if (body.code && (await Lesson.exists({ code: body.code, _id: { $ne: lesson._id } }))) {
    throw fieldConflict("code", "A lesson with this code already exists.");
  }
  if (topicId && topicId !== lesson.topicId.toString()) {
    const topic = await Topic.findOne({ _id: topicId, courseId: lesson.courseId }).select("strandId").lean();
    if (!topic) throw new AppError(400, "bad_topic", "Pick a topic from the same course.");
    Object.assign(set, { topicId: topic._id, strandId: topic.strandId, order: await nextOrder("lesson", { topicId: topic._id }) });
  }
  try {
    const updated = await Lesson.findByIdAndUpdate(lesson._id, { $set: set }, { returnDocument: "after", runValidators: true }).lean();
    if (!updated) throw notFound("Lesson not found.");
    return ok({ lesson: toLessonDto(updated) });
  } catch (error) {
    if (isDuplicateKey(error)) throw fieldConflict("code", "A lesson with this code already exists.");
    throw error;
  }
});

export const DELETE = handle(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const lesson = await findLesson(ctx);
  await Lesson.deleteOne({ _id: lesson._id });
  return noContent();
});
