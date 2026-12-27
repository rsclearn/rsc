import type { CourseYearGroup, LessonDelivery, MarkingType, Subject } from "@/config/curriculum";

export interface CourseDto {
  id: string;
  code: string;
  title: string;
  slug: string;
  yearGroup: CourseYearGroup;
  subject: Subject;
  description: string;
  colour: string;
  order: number;
  updatedAt: string;
}

/** Course list row, with counts for the admin table. */
export interface CourseSummaryDto extends CourseDto {
  strandCount: number;
  topicCount: number;
  lessonCount: number;
  approvedCount: number;
  totalMinutes: number;
}

export interface StrandDto {
  id: string;
  courseId: string;
  title: string;
  order: number;
}

export interface TopicDto {
  id: string;
  courseId: string;
  strandId: string;
  title: string;
  order: number;
}

/** A lesson row in the course tree (no long text). */
export interface LessonSummaryDto {
  id: string;
  code: string;
  topicId: string;
  title: string;
  order: number;
  durationMin: number;
  approved: boolean;
  hasOwnVideo: boolean;
  videoCodes: string[];
}

export interface CheckQuestionDto {
  question: string;
  answer: string;
  feedback: string;
  marking: MarkingType;
  markingRule: string;
}

export interface LessonDto {
  id: string;
  code: string;
  courseId: string;
  strandId: string;
  topicId: string;
  order: number;
  title: string;
  objectives: string;
  outcomes: string;
  vocabulary: string[];
  durationMin: number;
  delivery: LessonDelivery;
  videoCodes: string[];
  /** Path of the video inside the media folder. */
  videoKey: string;
  /** True while the lesson still plays the shared placeholder video. */
  isPlaceholderVideo: boolean;
  script: string;
  workedExamples: string;
  guidedPractice: string;
  independentPractice: string;
  answerKey: string;
  misconceptions: string;
  worksheetNote: string;
  adultSupportNote: string;
  wordBank: string;
  content: string;
  checkQuestions: CheckQuestionDto[];
  prerequisiteCodes: string[];
  approved: boolean;
  approvedAt?: string;
  updatedAt: string;
}

export interface CourseTreeResponse {
  course: CourseSummaryDto;
  strands: StrandDto[];
  topics: TopicDto[];
  lessons: LessonSummaryDto[];
}

/** The lesson with its place in the course, for the editor's breadcrumbs and move menu. */
export interface SignedVideoDto {
  url: string;
  expiresAt: string;
}

export interface LessonDetailResponse {
  lesson: LessonDto;
  /** Short-lived signed link to preview the lesson's video. */
  video: SignedVideoDto;
  course: CourseDto;
  strands: StrandDto[];
  topics: TopicDto[];
}
