import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

/** A group of lessons inside a strand (the client's "unit"). */
const topicSchema = new Schema(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    strandId: { type: Schema.Types.ObjectId, ref: "Strand", required: true, index: true },
    title: { type: String, required: true, trim: true },
    order: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export type TopicRecord = InferSchemaType<typeof topicSchema>;
export const Topic = (models.Topic as Model<TopicRecord>) || model<TopicRecord>("Topic", topicSchema, "topics");
