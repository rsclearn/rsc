import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { topicUpdateSchema } from "@/forms/admin/course.form";
import { Lesson } from "@/server/models/lesson.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, handle, noContent, notFound, ok, readBody } from "@/server/lib/http";
import { nextOrder, toTopicDto } from "@/server/lib/curriculum";

type Ctx = { params: Promise<{ id: string }> };

async function findTopic(ctx: Ctx) {
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Topic not found.");
  const topic = await Topic.findById(id).lean();
  if (!topic) throw notFound("Topic not found.");
  return topic;
}

/** Rename, or move to another strand of the same course (added at the end; its lessons follow). */
export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const topic = await findTopic(ctx);
  const body = await readBody(req, topicUpdateSchema);
  const set: Record<string, unknown> = {};
  if (body.title) set.title = body.title;
  if (body.strandId && body.strandId !== topic.strandId.toString()) {
    const strand = await Strand.findOne({ _id: body.strandId, courseId: topic.courseId }).select("_id").lean();
    if (!strand) throw new AppError(400, "bad_strand", "Pick a strand from the same course.");
    set.strandId = strand._id;
    set.order = await nextOrder("topic", { strandId: strand._id });
    await Lesson.updateMany({ topicId: topic._id }, { $set: { strandId: strand._id } });
  }
  const updated = await Topic.findByIdAndUpdate(topic._id, { $set: set }, { returnDocument: "after" }).lean();
  if (!updated) throw notFound("Topic not found.");
  return ok({ topic: toTopicDto(updated) });
});

/** Only an empty topic can be deleted. */
export const DELETE = handle(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const topic = await findTopic(ctx);
  if (await Lesson.exists({ topicId: topic._id })) throw new AppError(409, "not_empty", "Delete or move this topic's lessons first.");
  await Topic.deleteOne({ _id: topic._id });
  return noContent();
});
