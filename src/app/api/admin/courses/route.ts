import { type NextRequest } from "next/server";
import { COURSE_COLOURS } from "@/config/curriculum";
import { courseCreateSchema } from "@/forms/admin/course.form";
import { Course } from "@/server/models/course.model";
import { requireAdmin } from "@/server/lib/guards";
import { fieldConflict, handle, isDuplicateKey, ok, readBody } from "@/server/lib/http";
import { courseCounts, nextOrder, toCourseDto, toCourseSummary, uniqueCourseSlug } from "@/server/lib/curriculum";

/** Every course, in admin order, with strand, topic, lesson and approval counts. */
export const GET = handle(async () => {
  await requireAdmin();
  const courses = await Course.find().sort({ order: 1, yearGroup: 1, subject: 1 }).lean();
  const counts = await courseCounts(courses.map((c) => c._id));
  return ok({ courses: courses.map((c) => ({ ...toCourseDto(c), ...counts(c._id) })) });
});

export const POST = handle(async (req: NextRequest) => {
  await requireAdmin();
  const body = await readBody(req, courseCreateSchema);
  if (await Course.exists({ code: body.code })) throw fieldConflict("code", "A course with this code already exists.");
  const order = await nextOrder("course");
  try {
    const course = await Course.create({
      ...body,
      slug: await uniqueCourseSlug(body.title),
      colour: body.colour ?? COURSE_COLOURS[order % COURSE_COLOURS.length],
      order,
    });
    return ok({ course: await toCourseSummary(course.toObject()) }, 201);
  } catch (error) {
    if (isDuplicateKey(error)) throw fieldConflict("code", "A course with this code already exists.");
    throw error;
  }
});
