import { type NextRequest } from "next/server";
import { lessonCreateSchema } from "@/forms/admin/course.form";
import { Lesson } from "@/server/models/lesson.model";
import { Topic } from "@/server/models/topic.model";
import { requireAdmin } from "@/server/lib/guards";
import { fieldConflict, handle, isDuplicateKey, notFound, ok, readBody } from "@/server/lib/http";
import { nextOrder, toLessonDto } from "@/server/lib/curriculum";
import { sanitizeRichText } from "@/server/lib/sanitize";

/** Add a lesson to the end of a topic. New lessons start as not approved, with the placeholder video. */
export const POST = handle(async (req: NextRequest) => {
  await requireAdmin();
  const { topicId, ...body } = await readBody(req, lessonCreateSchema);
  const topic = await Topic.findById(topicId).select("courseId strandId").lean();
  if (!topic) throw notFound("Topic not found.");
  if (await Lesson.exists({ code: body.code })) throw fieldConflict("code", "A lesson with this code already exists.");
  try {
    const lesson = await Lesson.create({
      ...body,
      ...(body.content !== undefined ? { content: sanitizeRichText(body.content) } : {}),
      courseId: topic.courseId,
      strandId: topic.strandId,
      topicId: topic._id,
      order: await nextOrder("lesson", { topicId: topic._id }),
    });
    return ok({ lesson: toLessonDto(lesson.toObject()) }, 201);
  } catch (error) {
    if (isDuplicateKey(error)) throw fieldConflict("code", "A lesson with this code already exists.");
    throw error;
  }
});
