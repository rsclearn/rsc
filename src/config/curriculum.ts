/** Course rules shared by forms, API routes, models and the curriculum seed. */
export const COURSE_YEAR_GROUPS = [1, 2, 3, 4, 5, 6] as const;
export type CourseYearGroup = (typeof COURSE_YEAR_GROUPS)[number];

export const SUBJECTS = ["maths", "english"] as const;
export type Subject = (typeof SUBJECTS)[number];
export const SUBJECT_LABELS: Record<Subject, string> = { maths: "Maths", english: "English" };

/** How a lesson gets its teaching video (from the client's files). */
export const LESSON_DELIVERY = ["recorded_dedicated", "recorded_shared"] as const;
export type LessonDelivery = (typeof LESSON_DELIVERY)[number];
export const DELIVERY_LABELS: Record<LessonDelivery, string> = {
  recorded_dedicated: "Own video",
  recorded_shared: "Shares another lesson's video",
};

export const MARKING_TYPES = ["automatic", "human"] as const;
export type MarkingType = (typeof MARKING_TYPES)[number];

/**
 * Every lesson plays this video until its own recording is ready. Lessons keep the client's
 * video codes (VID-…) so each one can be replaced as videos are made.
 * Video files live in the private S3 bucket under AWS_S3_MEDIA_PREFIX; `videoKey` is the path
 * inside that folder (it is also the path on CloudFront).
 */
export const PLACEHOLDER_VIDEO_KEY = "placeholder/lesson-placeholder.mp4";

/** How long a signed video link works. Long enough for a lesson, short enough that a shared link dies. */
export const VIDEO_LINK_TTL_SECONDS = 2 * 60 * 60;

/** A lesson counts as watched once the child has seen this share of the video. */
export const LESSON_COMPLETE_RATIO = 0.9;

export const COURSE_COLOURS = ["#3b38c4", "#e8604c", "#2f9e6e", "#f2b632", "#7b5cd6", "#1f8fc7"] as const;

export const CURRICULUM_LIMITS = {
  title: 160,
  description: 1000,
  /** Long text fields (scripts, practice, notes). */
  text: 20_000,
  /** The lesson's rich text (HTML). */
  content: 200_000,
  checkQuestions: 20,
  vocabulary: 60,
} as const;
