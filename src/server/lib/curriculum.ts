import "server-only";
import type { Types } from "mongoose";
import { PLACEHOLDER_VIDEO_URL, type CourseYearGroup, type Subject } from "@/config/curriculum";
import { Course, type CourseRecord } from "@/server/models/course.model";
import { Lesson, type LessonRecord } from "@/server/models/lesson.model";
import { Strand, type StrandRecord } from "@/server/models/strand.model";
import { Topic, type TopicRecord } from "@/server/models/topic.model";
import type {
  CourseDto,
  CourseSummaryDto,
  LessonDto,
  LessonSummaryDto,
  StrandDto,
  TopicDto,
} from "@/services/admin/courses/courses.types";

type WithId<T> = T & { _id: Types.ObjectId; updatedAt?: Date };

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** The next free `order` value among siblings (appends to the end). */
export async function nextOrder(model: "course" | "strand" | "topic" | "lesson", filter: Record<string, unknown> = {}) {
  const M = { course: Course, strand: Strand, topic: Topic, lesson: Lesson }[model] as unknown as typeof Course;
  const last = await M.findOne(filter).sort({ order: -1 }).select("order").lean();
  return (last?.order ?? -1) + 1;
}

/** Fields for the course list counts, keyed by course id. */
export async function courseCounts(courseIds: Types.ObjectId[]) {
  const match = { courseId: { $in: courseIds } };
  const [strands, topics, lessons] = await Promise.all([
    Strand.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: match }, { $group: { _id: "$courseId", n: { $sum: 1 } } }]),
    Topic.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: match }, { $group: { _id: "$courseId", n: { $sum: 1 } } }]),
    Lesson.aggregate<{ _id: Types.ObjectId; n: number; approved: number; minutes: number }>([
      { $match: match },
      { $group: { _id: "$courseId", n: { $sum: 1 }, approved: { $sum: { $cond: ["$approved", 1, 0] } }, minutes: { $sum: "$durationMin" } } },
    ]),
  ]);
  const byId = <T extends { _id: Types.ObjectId }>(rows: T[]) => new Map(rows.map((r) => [r._id.toString(), r]));
  const s = byId(strands), t = byId(topics), l = byId(lessons);
  return (id: Types.ObjectId) => {
    const key = id.toString();
    return {
      strandCount: s.get(key)?.n ?? 0,
      topicCount: t.get(key)?.n ?? 0,
      lessonCount: l.get(key)?.n ?? 0,
      approvedCount: l.get(key)?.approved ?? 0,
      totalMinutes: l.get(key)?.minutes ?? 0,
    };
  };
}

export function toCourseDto(c: WithId<CourseRecord>): CourseDto {
  return {
    id: c._id.toString(),
    code: c.code,
    title: c.title,
    slug: c.slug,
    yearGroup: c.yearGroup as CourseYearGroup,
    subject: c.subject as Subject,
    description: c.description ?? "",
    colour: c.colour ?? "#3b38c4",
    order: c.order,
    updatedAt: (c.updatedAt ?? new Date()).toISOString(),
  };
}

export async function toCourseSummary(c: WithId<CourseRecord>): Promise<CourseSummaryDto> {
  const counts = await courseCounts([c._id]);
  return { ...toCourseDto(c), ...counts(c._id) };
}

export function toStrandDto(s: WithId<StrandRecord>): StrandDto {
  return { id: s._id.toString(), courseId: s.courseId.toString(), title: s.title, order: s.order };
}

export function toTopicDto(t: WithId<TopicRecord>): TopicDto {
  return { id: t._id.toString(), courseId: t.courseId.toString(), strandId: t.strandId.toString(), title: t.title, order: t.order };
}

export function toLessonSummary(l: WithId<LessonRecord>): LessonSummaryDto {
  return {
    id: l._id.toString(),
    code: l.code,
    topicId: l.topicId.toString(),
    title: l.title,
    order: l.order,
    durationMin: l.durationMin,
    approved: l.approved,
    hasOwnVideo: !!l.videoUrl && l.videoUrl !== PLACEHOLDER_VIDEO_URL,
    videoCodes: l.videoCodes,
  };
}

export function toLessonDto(l: WithId<LessonRecord>): LessonDto {
  return {
    id: l._id.toString(),
    code: l.code,
    courseId: l.courseId.toString(),
    strandId: l.strandId.toString(),
    topicId: l.topicId.toString(),
    order: l.order,
    title: l.title,
    objectives: l.objectives,
    outcomes: l.outcomes,
    vocabulary: l.vocabulary,
    durationMin: l.durationMin,
    delivery: l.delivery as LessonDto["delivery"],
    videoCodes: l.videoCodes,
    videoUrl: l.videoUrl,
    isPlaceholderVideo: !l.videoUrl || l.videoUrl === PLACEHOLDER_VIDEO_URL,
    script: l.script,
    workedExamples: l.workedExamples,
    guidedPractice: l.guidedPractice,
    independentPractice: l.independentPractice,
    answerKey: l.answerKey,
    misconceptions: l.misconceptions,
    worksheetNote: l.worksheetNote,
    adultSupportNote: l.adultSupportNote,
    wordBank: l.wordBank,
    content: l.content,
    checkQuestions: l.checkQuestions.map((q) => ({
      question: q.question,
      answer: q.answer,
      feedback: q.feedback,
      marking: q.marking as LessonDto["checkQuestions"][number]["marking"],
      markingRule: q.markingRule,
    })),
    prerequisiteCodes: l.prerequisiteCodes,
    approved: l.approved,
    approvedAt: l.approvedAt?.toISOString(),
    updatedAt: (l.updatedAt ?? new Date()).toISOString(),
  };
}

/** A unique slug for a course title (adds -2, -3 … when taken). */
export async function uniqueCourseSlug(title: string, exceptId?: Types.ObjectId | string) {
  const base = slugify(title) || "course";
  for (let i = 1; ; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const taken = await Course.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });
    if (!taken) return slug;
  }
}
