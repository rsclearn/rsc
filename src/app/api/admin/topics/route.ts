import { type NextRequest } from "next/server";
import { topicCreateSchema } from "@/forms/admin/course.form";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { requireAdmin } from "@/server/lib/guards";
import { handle, notFound, ok, readBody } from "@/server/lib/http";
import { nextOrder, toTopicDto } from "@/server/lib/curriculum";

/** Add a topic to the end of a strand. */
export const POST = handle(async (req: NextRequest) => {
  await requireAdmin();
  const body = await readBody(req, topicCreateSchema);
  const strand = await Strand.findById(body.strandId).select("courseId").lean();
  if (!strand) throw notFound("Strand not found.");
  const topic = await Topic.create({
    courseId: strand.courseId,
    strandId: strand._id,
    title: body.title,
    order: await nextOrder("topic", { strandId: strand._id }),
  });
  return ok({ topic: toTopicDto(topic.toObject()) }, 201);
});
