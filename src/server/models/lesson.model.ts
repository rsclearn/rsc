import "server-only";
import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { LESSON_DELIVERY, MARKING_TYPES, PLACEHOLDER_VIDEO_KEY } from "@/config/curriculum";

const checkQuestionSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, default: "" },
    feedback: { type: String, default: "" },
    marking: { type: String, enum: MARKING_TYPES, default: "automatic" },
    markingRule: { type: String, default: "" },
  },
  { _id: false },
);

const lessonSchema = new Schema(
  {
    /** Client lesson id, e.g. RSC-Y5-MAT-PV01-L01. */
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    strandId: { type: Schema.Types.ObjectId, ref: "Strand", required: true, index: true },
    topicId: { type: Schema.Types.ObjectId, ref: "Topic", required: true, index: true },
    order: { type: Number, required: true, default: 0 },

    title: { type: String, required: true, trim: true },
    objectives: { type: String, default: "" },
    outcomes: { type: String, default: "" },
    vocabulary: { type: [String], default: [] },
    durationMin: { type: Number, default: 20 },

    /** Video: one shared placeholder until the lesson's own recording is uploaded. */
    delivery: { type: String, enum: LESSON_DELIVERY, default: "recorded_dedicated" },
    videoCodes: { type: [String], default: [] },
    /** Path of the video file inside the media folder (S3 key without the prefix = CloudFront path). */
    videoKey: { type: String, default: PLACEHOLDER_VIDEO_KEY },

    /** Teaching material from the client's files. */
    script: { type: String, default: "" },
    workedExamples: { type: String, default: "" },
    guidedPractice: { type: String, default: "" },
    independentPractice: { type: String, default: "" },
    answerKey: { type: String, default: "" },
    misconceptions: { type: String, default: "" },
    worksheetNote: { type: String, default: "" },
    adultSupportNote: { type: String, default: "" },
    wordBank: { type: String, default: "" },

    /** Child-facing lesson text (sanitised HTML from the rich text editor). Empty until written. */
    content: { type: String, default: "" },
    checkQuestions: { type: [checkQuestionSchema], default: [] },
    prerequisiteCodes: { type: [String], default: [] },

    /** Nothing reaches children until an admin approves the lesson. */
    approved: { type: Boolean, default: false, index: true },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true },
);

lessonSchema.index({ topicId: 1, order: 1 });

export type LessonRecord = InferSchemaType<typeof lessonSchema>;
export type CheckQuestionRecord = InferSchemaType<typeof checkQuestionSchema>;
export const Lesson = (models.Lesson as Model<LessonRecord>) || model<LessonRecord>("Lesson", lessonSchema, "lessons");
