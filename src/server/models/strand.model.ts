import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

/** A group of topics inside a course (the client's "domain"). */
const strandSchema = new Schema(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    title: { type: String, required: true, trim: true },
    order: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export type StrandRecord = InferSchemaType<typeof strandSchema>;
export const Strand = (models.Strand as Model<StrandRecord>) || model<StrandRecord>("Strand", strandSchema, "strands");
