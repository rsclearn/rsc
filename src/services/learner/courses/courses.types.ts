import type { CourseYearGroup, Subject } from "@/config/curriculum";
import type { AccessState } from "@/config/billing";

export type LearnerLessonStatus = "new" | "started" | "done";

export interface LearnerCourseDto {
  id: string;
  title: string;
  slug: string;
  yearGroup: CourseYearGroup | number;
  subject: Subject;
  description: string;
  colour: string;
  lessonCount: number;
  completedCount: number;
  startedCount: number;
  /** Lessons done, as a percentage of the course. */
  pct: number;
  minutes: number;
}

export interface LessonProgressDto {
  /** Where to resume (0 once the lesson is done, so it plays from the start again). */
  positionSec: number;
  watchedSec: number;
  durationSec: number;
  completed: boolean;
  completedAt?: string;
  pct: number;
}

export interface ContinueDto {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
  topicTitle: string;
  /** True when the child has already started this lesson ("Keep watching"). */
  started: boolean;
  pct: number;
}

export interface LearnerHomeResponse {
  child: { nickname: string; yearGroup: number };
  /** Whether the family's plan lets this child learn; `message` explains why not. */
  access: { allowed: boolean; state: AccessState; message: string | null };
  continue?: ContinueDto;
  courses: LearnerCourseDto[];
}

export interface LearnerLessonRowDto {
  id: string;
  title: string;
  durationMin: number;
  status: LearnerLessonStatus;
  pct: number;
}

export interface LearnerCourseResponse {
  course: LearnerCourseDto;
  /** The lesson to open next (first not done), for the "Continue" button. */
  nextLessonId?: string;
  strands: { id: string; title: string; topics: { id: string; title: string; lessons: LearnerLessonRowDto[] }[] }[];
}

export interface LearnerLessonResponse {
  lesson: {
    id: string;
    code: string;
    title: string;
    objectives: string;
    outcomes: string;
    vocabulary: string[];
    durationMin: number;
    /** Sanitised HTML; empty until the children's lesson text is written. */
    content: string;
    hasOwnVideo: boolean;
  };
  course: { id: string; title: string; colour: string };
  strand: { title: string };
  topic: { title: string };
  video: { url: string; expiresAt: string };
  progress: LessonProgressDto;
  position: { index: number; total: number };
  prev?: { id: string; title: string };
  next?: { id: string; title: string };
}
