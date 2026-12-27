import { type NextRequest } from "next/server";
import { reorderSchema } from "@/forms/admin/course.form";
import { Course } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, handle, noContent, readBody } from "@/server/lib/http";

const MODELS = { course: Course, strand: Strand, topic: Topic, lesson: Lesson } as const;
/** The field that ties each kind to its parent. Courses have no parent. */
const PARENT_FIELD = { course: null, strand: "courseId", topic: "strandId", lesson: "topicId" } as const;

/**
 * Save a new order. `ids` must be exactly the current children of `parentId` (every one, once),
 * so a stale screen cannot drop or duplicate items.
 */
export const POST = handle(async (req: NextRequest) => {
  await requireAdmin();
  const { kind, parentId, ids } = await readBody(req, reorderSchema);
  const M = MODELS[kind] as unknown as typeof Course;
  const field = PARENT_FIELD[kind];
  const filter = field ? { [field]: parentId } : {};

  const current = await M.find(filter).select("_id").lean();
  const currentIds = new Set(current.map((d) => d._id.toString()));
  if (current.length !== ids.length || ids.some((id) => !currentIds.has(id))) {
    throw new AppError(409, "stale_order", "This list changed since you opened it. Refresh and try again.");
  }
  await M.bulkWrite(ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { $set: { order } } } })));
  return noContent();
});
