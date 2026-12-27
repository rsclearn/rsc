import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { lessonApprovalSchema } from "@/forms/admin/course.form";
import { Lesson } from "@/server/models/lesson.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, notFound, ok, readBody } from "@/server/lib/http";
import { toLessonDto } from "@/server/lib/curriculum";

type Ctx = { params: Promise<{ id: string }> };

/** Approve a lesson (it can then be shown to children) or set it back to not approved. */
export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  const { adminId } = await requireAdmin();
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Lesson not found.");
  const { approved } = await readBody(req, lessonApprovalSchema);
  const lesson = await Lesson.findByIdAndUpdate(
    id,
    { $set: approved ? { approved, approvedAt: new Date(), approvedBy: adminId } : { approved, approvedAt: null, approvedBy: null } },
    { returnDocument: "after" },
  ).lean();
  if (!lesson) throw notFound("Lesson not found.");
  return ok({ lesson: toLessonDto(lesson) });
});
