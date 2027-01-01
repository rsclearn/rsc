import "server-only";
import { connectDB } from "@/server/db";
import { Course } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import type { Subject } from "@/config/curriculum";

/**
 * The public course catalogue (website). Shows courses with their strands, topics and how many lessons
 * they have. Lesson titles and content are not shown publicly: lessons still need approval.
 */
export interface PublicCourse {
  slug: string;
  title: string;
  yearGroup: number;
  subject: Subject;
  description: string;
  colour: string;
  strandCount: number;
  topicCount: number;
  lessonCount: number;
  minutes: number;
}

export async function listPublicCourses(): Promise<PublicCourse[]> {
  try {
    await connectDB();
    const [courses, strands, topics, lessons] = await Promise.all([
      Course.find().sort({ yearGroup: 1, order: 1 }).lean(),
      Strand.aggregate<{ _id: unknown; n: number }>([{ $group: { _id: "$courseId", n: { $sum: 1 } } }]),
      Topic.aggregate<{ _id: unknown; n: number }>([{ $group: { _id: "$courseId", n: { $sum: 1 } } }]),
      Lesson.aggregate<{ _id: unknown; n: number; min: number }>([{ $group: { _id: "$courseId", n: { $sum: 1 }, min: { $sum: "$durationMin" } } }]),
    ]);
    const by = <T extends { _id: unknown }>(rows: T[]) => new Map(rows.map((r) => [String(r._id), r]));
    const s = by(strands), t = by(topics), l = by(lessons);
    return courses.map((c) => ({
      slug: c.slug,
      title: c.title,
      yearGroup: c.yearGroup,
      subject: c.subject as Subject,
      description: c.description ?? "",
      colour: c.colour ?? "#3b38c4",
      strandCount: s.get(String(c._id))?.n ?? 0,
      topicCount: t.get(String(c._id))?.n ?? 0,
      lessonCount: l.get(String(c._id))?.n ?? 0,
      minutes: l.get(String(c._id))?.min ?? 0,
    }));
  } catch (error) {
    console.error("[courses] could not load the catalogue", error);
    return [];
  }
}

export async function publicCourseOutline(slug: string) {
  await connectDB();
  const course = await Course.findOne({ slug }).lean();
  if (!course) return null;
  const [strands, topics, lessons] = await Promise.all([
    Strand.find({ courseId: course._id }).sort({ order: 1 }).select("title").lean(),
    Topic.find({ courseId: course._id }).sort({ order: 1 }).select("title strandId").lean(),
    Lesson.aggregate<{ _id: unknown; n: number; min: number }>([{ $match: { courseId: course._id } }, { $group: { _id: "$topicId", n: { $sum: 1 }, min: { $sum: "$durationMin" } } }]),
  ]);
  const perTopic = new Map(lessons.map((r) => [String(r._id), r]));
  return {
    course: { slug: course.slug, title: course.title, yearGroup: course.yearGroup, subject: course.subject as Subject, description: course.description ?? "" },
    lessonCount: lessons.reduce((n, r) => n + r.n, 0),
    minutes: lessons.reduce((n, r) => n + r.min, 0),
    strands: strands.map((st) => ({
      title: st.title,
      topics: topics
        .filter((tp) => tp.strandId.equals(st._id))
        .map((tp) => ({ title: tp.title, lessons: perTopic.get(String(tp._id))?.n ?? 0 })),
    })),
  };
}
