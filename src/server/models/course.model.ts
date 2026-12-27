import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { COURSE_YEAR_GROUPS, SUBJECTS } from "@/config/curriculum";

const courseSchema = new Schema(
  {
    /** Client code, e.g. RSC-Y5-MAT. */
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    yearGroup: { type: Number, required: true, enum: COURSE_YEAR_GROUPS },
    subject: { type: String, required: true, enum: SUBJECTS },
    description: { type: String, default: "" },
    colour: { type: String, default: "#3b38c4" },
    order: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export type CourseRecord = InferSchemaType<typeof courseSchema>;
export const Course = (models.Course as Model<CourseRecord>) || model<CourseRecord>("Course", courseSchema, "courses");
