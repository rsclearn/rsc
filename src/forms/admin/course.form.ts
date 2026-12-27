import { z } from "zod";
import { COURSE_YEAR_GROUPS, type CourseYearGroup, CURRICULUM_LIMITS as L, LESSON_DELIVERY, MARKING_TYPES, SUBJECTS } from "@/config/curriculum";

/** Schemas for the admin course module, shared by the forms, the API routes and the curriculum seed. */

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");
const code = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, "Enter a code (at least 3 characters)")
  .max(40)
  .regex(/^[A-Z0-9-]+$/, "Use letters, numbers and hyphens only");
const title = z.string().trim().min(2, "Enter a title (at least 2 characters)").max(L.title, `Keep the title under ${L.title} characters`);
const text = z.string().max(L.text, "This text is too long");
/** Accepts a list, or text separated by commas or new lines (the form's text box). */
const wordList = z
  .union([z.array(z.string()), z.string()])
  .transform((v) => (Array.isArray(v) ? v : v.split(/[,\n]/)).map((w) => w.trim()).filter(Boolean))
  .pipe(z.array(z.string().max(80)).max(L.vocabulary, `Up to ${L.vocabulary} words`));

// ---------- Courses ----------
export const courseCreateSchema = z.object({
  code,
  title,
  yearGroup: z.coerce
    .number({ error: "Pick a year group" })
    .refine((y): y is CourseYearGroup => (COURSE_YEAR_GROUPS as readonly number[]).includes(y), "Pick a year group"),
  subject: z.enum(SUBJECTS, { error: "Pick a subject" }),
  description: z.string().trim().max(L.description).default(""),
  colour: z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a colour").optional(),
});
export const courseUpdateSchema = courseCreateSchema.partial();
export type CourseFormValues = z.input<typeof courseCreateSchema>;
export type CourseCreateRequest = z.output<typeof courseCreateSchema>;
export type CourseUpdateRequest = z.output<typeof courseUpdateSchema>;

// ---------- Strands and topics ----------
export const strandCreateSchema = z.object({ courseId: objectIdSchema, title });
export const strandUpdateSchema = z.object({ title });
export type StrandCreateRequest = z.output<typeof strandCreateSchema>;

export const topicCreateSchema = z.object({ strandId: objectIdSchema, title });
/** Rename, or move the topic to another strand of the same course. */
export const topicUpdateSchema = z.object({ title: title.optional(), strandId: objectIdSchema.optional() });
export type TopicCreateRequest = z.output<typeof topicCreateSchema>;
export type TopicUpdateRequest = z.output<typeof topicUpdateSchema>;

/** Single-title forms (add or rename a strand, topic or lesson). */
export const titleFormSchema = z.object({ title });
export type TitleFormValues = z.input<typeof titleFormSchema>;

// ---------- Lessons ----------
export const checkQuestionSchema = z.object({
  question: z.string().trim().min(1, "Enter the question").max(2000),
  answer: z.string().trim().max(2000).default(""),
  feedback: z.string().trim().max(2000).default(""),
  marking: z.enum(MARKING_TYPES).default("automatic"),
  markingRule: z.string().trim().max(2000).default(""),
});

const lessonFields = {
  title,
  objectives: text,
  outcomes: text,
  vocabulary: wordList,
  durationMin: z.coerce.number({ error: "Enter the minutes" }).int("Whole minutes only").min(1, "At least 1 minute").max(180, "At most 180 minutes"),
  delivery: z.enum(LESSON_DELIVERY),
  videoCodes: wordList,
  script: text,
  workedExamples: text,
  guidedPractice: text,
  independentPractice: text,
  answerKey: text,
  misconceptions: text,
  worksheetNote: text,
  adultSupportNote: text,
  wordBank: text,
  content: z.string().max(L.content, "The lesson text is too long"),
  checkQuestions: z.array(checkQuestionSchema).max(L.checkQuestions, `Up to ${L.checkQuestions} questions`),
  prerequisiteCodes: wordList,
};

export const lessonCreateSchema = z.object({ topicId: objectIdSchema, code, ...lessonFields }).partial().required({ topicId: true, code: true, title: true });
/** Edit any field; `topicId` moves the lesson to another topic of the same course. */
export const lessonUpdateSchema = z.object({ topicId: objectIdSchema, code, ...lessonFields }).partial();
export type LessonCreateRequest = z.output<typeof lessonCreateSchema>;
export type LessonUpdateRequest = z.output<typeof lessonUpdateSchema>;

/** The lesson editor form (every field present). */
export const lessonFormSchema = z.object({ code, ...lessonFields });
export type LessonFormValues = z.input<typeof lessonFormSchema>;
export type LessonFormOutput = z.output<typeof lessonFormSchema>;

export const lessonApprovalSchema = z.object({ approved: z.boolean() });
export type LessonApprovalRequest = z.output<typeof lessonApprovalSchema>;

// ---------- Ordering ----------
export const REORDER_KINDS = ["course", "strand", "topic", "lesson"] as const;
export const reorderSchema = z
  .object({
    kind: z.enum(REORDER_KINDS),
    /** The course (strands), strand (topics) or topic (lessons) being reordered. Not used for courses. */
    parentId: objectIdSchema.optional(),
    ids: z.array(objectIdSchema).min(1).max(500),
  })
  .refine((v) => v.kind === "course" || v.parentId, { message: "parentId is required", path: ["parentId"] })
  .refine((v) => new Set(v.ids).size === v.ids.length, { message: "Duplicate ids", path: ["ids"] });
export type ReorderRequest = z.output<typeof reorderSchema>;
