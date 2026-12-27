import { isValidObjectId } from "mongoose";
import { type NextRequest } from "next/server";
import { strandUpdateSchema } from "@/forms/admin/course.form";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { requireAdmin } from "@/server/lib/guards";
import { AppError, handle, noContent, notFound, ok, readBody } from "@/server/lib/http";
import { toStrandDto } from "@/server/lib/curriculum";

type Ctx = { params: Promise<{ id: string }> };

async function strandId(ctx: Ctx) {
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) throw notFound("Strand not found.");
  return id;
}

export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const id = await strandId(ctx);
  const body = await readBody(req, strandUpdateSchema);
  const strand = await Strand.findByIdAndUpdate(id, { $set: body }, { returnDocument: "after" }).lean();
  if (!strand) throw notFound("Strand not found.");
  return ok({ strand: toStrandDto(strand) });
});

/** Only an empty strand can be deleted. */
export const DELETE = handle(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const id = await strandId(ctx);
  if (!(await Strand.exists({ _id: id }))) throw notFound("Strand not found.");
  if (await Topic.exists({ strandId: id })) throw new AppError(409, "not_empty", "Delete or move this strand's topics first.");
  await Strand.deleteOne({ _id: id });
  return noContent();
});
