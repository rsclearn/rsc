import { type NextRequest } from "next/server";
import { strandCreateSchema } from "@/forms/admin/course.form";
import { Course } from "@/server/models/course.model";
import { Strand } from "@/server/models/strand.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, notFound, ok, readBody } from "@/server/lib/http";
import { nextOrder, toStrandDto } from "@/server/lib/curriculum";

/** Add a strand to the end of a course. */
export const POST = handle(async (req: NextRequest) => {
  await requireAdmin();
  const body = await readBody(req, strandCreateSchema);
  if (!(await Course.exists({ _id: body.courseId }))) throw notFound("Course not found.");
  const strand = await Strand.create({ ...body, order: await nextOrder("strand", { courseId: body.courseId }) });
  return ok({ strand: toStrandDto(strand.toObject()) }, 201);
});
