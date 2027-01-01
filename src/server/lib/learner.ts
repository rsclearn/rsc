import "server-only";
import type { Types } from "mongoose";
import { LESSON_COMPLETE_RATIO, PLACEHOLDER_VIDEO_KEY } from "@/config/curriculum";
import { Course, type CourseRecord } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { LessonProgress, type LessonProgressRecord } from "@/server/models/lesson-progress.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { env } from "./env";
import { AppError, notFound } from "./http";
import { childLearningAccess } from "./billing";
import { Child } from "@/server/models/child.model";
import type { AccessState } from "@/config/billing";
import type { CourseYearGroup } from "@/config/curriculum";
import type {
  LearnerCourseDto,
  LearnerLessonStatus,
  LessonProgressDto,
} from "@/services/learner/courses/courses.types";

type Id = Types.ObjectId;
type ProgressRow = LessonProgressRecord & { _id: Id };

/**
 * Which lessons a child may see. Children see approved lessons only. LEARNER_SHOW_UNAPPROVED=true
 * (local and dev only) shows everything so the screens can be tested before content is approved.
 *
 * Which courses a child may open is decided by their family's plan: see `requireLearning()`.
 */
export function visibleLessonFilter(): Record<string, unknown> {
  return env.learnerShowUnapproved ? {} : { approved: true };
}

export const pctOf = (p?: Pick<ProgressRow, "watchedSec" | "durationSec" | "completed"> | null) =>
  !p ? 0 : p.completed ? 100 : p.durationSec > 0 ? Math.min(99, Math.round((p.watchedSec / p.durationSec) * 100)) : 0;

export const statusOf = (p?: ProgressRow | null): LearnerLessonStatus => (!p ? "new" : p.completed ? "done" : "started");

export function toProgressDto(p?: ProgressRow | null): LessonProgressDto {
  return {
    positionSec: p?.completed ? 0 : (p?.positionSec ?? 0),
    watchedSec: p?.watchedSec ?? 0,
    durationSec: p?.durationSec ?? 0,
    completed: !!p?.completed,
    completedAt: p?.completedAt?.toISOString(),
    pct: pctOf(p),
  };
}

/** True once the child has watched enough of the video to count the lesson as done. */
export const isWatched = (watchedSec: number, durationSec: number) => durationSec > 0 && watchedSec >= durationSec * LESSON_COMPLETE_RATIO;

export interface OutlineLesson {
  id: string;
  code: string;
  title: string;
  durationMin: number;
  strandId: string;
  topicId: string;
  hasOwnVideo: boolean;
}

/** A course's visible lessons in teaching order: strand order → topic order → lesson order. */
export async function courseOutline(courseId: Id | string) {
  const [strands, topics, lessons] = await Promise.all([
    Strand.find({ courseId }).sort({ order: 1 }).select("title order").lean(),
    Topic.find({ courseId }).sort({ order: 1 }).select("strandId title order").lean(),
    Lesson.find({ courseId, ...visibleLessonFilter() }).sort({ order: 1 }).select("code title durationMin topicId strandId videoKey").lean(),
  ]);
  const ordered: OutlineLesson[] = [];
  const tree = strands.map((s) => ({
    id: s._id.toString(),
    title: s.title,
    topics: topics
      .filter((t) => t.strandId.equals(s._id))
      .map((t) => {
        const own = lessons
          .filter((l) => l.topicId.equals(t._id))
          .map((l) => ({
            id: l._id.toString(),
            code: l.code,
            title: l.title,
            durationMin: l.durationMin,
            strandId: s._id.toString(),
            topicId: t._id.toString(),
            hasOwnVideo: !!l.videoKey && l.videoKey !== PLACEHOLDER_VIDEO_KEY,
          }));
        ordered.push(...own);
        return { id: t._id.toString(), title: t.title, lessons: own };
      })
      .filter((t) => t.lessons.length),
  })).filter((s) => s.topics.length);
  return { tree, ordered };
}

/** What a child sees when their plan doesn't let them learn (shown on the learner screens). */
const LOCKED_MESSAGES: Record<AccessState | "not_on_plan", string> = {
  none: "Your grown-up needs to choose a plan before you can start learning.",
  trial: "",
  active: "",
  grace: "",
  paused: "Learning is paused for now. Ask your grown-up to check the payment details.",
  ended: "Your plan has ended. Ask your grown-up if you'd like to keep learning.",
  not_on_plan: "Ask your grown-up to add you to the family plan.",
};

/** The child's plan access: which year group they may open, or why they can't learn. */
export async function learnerAccess(childId: Id | string) {
  const child = await Child.findById(childId).select("parentId yearGroup nickname").lean();
  if (!child) throw notFound("Learner not found.");
  const access = await childLearningAccess(child);
  const message = access.allowed ? null : LOCKED_MESSAGES[access.state === "none" || !access.onPlan ? (access.state === "none" ? "none" : "not_on_plan") : access.state];
  return { child, ...access, message };
}

/** Throws 403 "no_access" unless the child may learn; returns the year group they may open. */
export async function requireLearning(childId: Id | string) {
  const access = await learnerAccess(childId);
  if (!access.allowed) throw new AppError(403, "no_access", access.message ?? LOCKED_MESSAGES.none);
  return access;
}

/** A course (or a lesson's course) must be the child's own year group. */
export function assertOwnYear(courseYear: number, childYear: number) {
  if (courseYear !== childYear) throw new AppError(403, "not_your_year", "This course is for a different year group.");
}

/** The courses the child can open (their own year group), with their progress. */
export async function learnerCourses(childId: Id | string, childYear: number): Promise<LearnerCourseDto[]> {
  const [courses, lessons, progress] = await Promise.all([
    Course.find({ yearGroup: childYear as CourseYearGroup }).sort({ order: 1 }).lean(),
    Lesson.find(visibleLessonFilter()).select("courseId durationMin").lean(),
    LessonProgress.find({ childId }).select("lessonId courseId completed watchedSec durationSec").lean(),
  ]);
  const progressByLesson = new Map(progress.map((p) => [p.lessonId.toString(), p]));
  const rows = courses
    .map((c) => {
      const own = lessons.filter((l) => l.courseId.equals(c._id));
      const mine = own.map((l) => progressByLesson.get(l._id.toString())).filter((p): p is (typeof progress)[number] => !!p);
      const completed = mine.filter((p) => p.completed).length;
      return {
        ...courseBasics(c),
        lessonCount: own.length,
        completedCount: completed,
        startedCount: mine.length - completed,
        pct: own.length ? Math.round((completed / own.length) * 100) : 0,
        minutes: own.reduce((n, l) => n + l.durationMin, 0),
      };
    })
    .filter((c) => c.lessonCount > 0);
  // Own year first, then the admin's course order.
  return rows.sort((a, b) => Number(b.yearGroup === childYear) - Number(a.yearGroup === childYear));
}

export function courseBasics(c: CourseRecord & { _id: Id }) {
  return {
    id: c._id.toString(),
    title: c.title,
    slug: c.slug,
    yearGroup: c.yearGroup,
    subject: c.subject as LearnerCourseDto["subject"],
    description: c.description ?? "",
    colour: c.colour ?? "#3b38c4",
  };
}

/** Progress records of one child for the given lessons, by lesson id. */
export async function progressFor(childId: Id | string, lessonIds: string[]) {
  const rows = await LessonProgress.find({ childId, lessonId: { $in: lessonIds } }).lean();
  return new Map(rows.map((p) => [p.lessonId.toString(), p]));
}
