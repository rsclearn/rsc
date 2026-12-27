import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { courseUpdateSchema } from "@/forms/admin/course.form";
import { Course } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, fieldConflict, handle, isDuplicateKey, noContent, notFound, ok, readBody } from "@/server/lib/http";
import { toCourseSummary, toLessonSummary, toStrandDto, toTopicDto, uniqueCourseSlug } from "@/server/lib/curriculum";

type Ctx = { params: Promise<{ id: string }> };

async function findCourse(ctx: Ctx) {
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Course not found.");
  const course = await Course.findById(id).lean();
  if (!course) throw notFound("Course not found.");
  return course;
}

/** The course with its full tree: strands → topics → lessons (lesson rows only, no long text). */
export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const course = await findCourse(ctx);
  const [strands, topics, lessons] = await Promise.all([
    Strand.find({ courseId: course._id }).sort({ order: 1 }).lean(),
    Topic.find({ courseId: course._id }).sort({ order: 1 }).lean(),
    Lesson.find({ courseId: course._id })
      .sort({ order: 1 })
      .select("code topicId title order durationMin approved videoUrl videoCodes")
      .lean(),
  ]);
  return ok({
    course: await toCourseSummary(course),
    strands: strands.map(toStrandDto),
    topics: topics.map(toTopicDto),
    lessons: lessons.map(toLessonSummary),
  });
});

export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const course = await findCourse(ctx);
  const body = await readBody(req, courseUpdateSchema);
  if (body.code && (await Course.exists({ code: body.code, _id: { $ne: course._id } }))) {
    throw fieldConflict("code", "A course with this code already exists.");
  }
  const slug = body.title && body.title !== course.title ? await uniqueCourseSlug(body.title, course._id) : undefined;
  try {
    const updated = await Course.findByIdAndUpdate(course._id, { $set: { ...body, ...(slug ? { slug } : {}) } }, { returnDocument: "after" }).lean();
    if (!updated) throw notFound("Course not found.");
    return ok({ course: await toCourseSummary(updated) });
  } catch (error) {
    if (isDuplicateKey(error)) throw fieldConflict("code", "A course with this code already exists.");
    throw error;
  }
});

/** Only an empty course can be deleted, so lessons are never removed by accident. */
export const DELETE = handle(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const course = await findCourse(ctx);
  if ((await Strand.exists({ courseId: course._id })) || (await Topic.exists({ courseId: course._id })) || (await Lesson.exists({ courseId: course._id }))) {
    throw new AppError(409, "not_empty", "Delete or move this course's strands first. Only an empty course can be deleted.");
  }
  await Course.deleteOne({ _id: course._id });
  return noContent();
});
