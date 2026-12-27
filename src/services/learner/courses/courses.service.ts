import { http, unwrap } from "@/services/http";
import type { LessonProgressRequest } from "@/forms/learner/lesson-progress.form";
import type { LearnerCourseResponse, LearnerHomeResponse, LearnerLessonResponse, LessonProgressDto } from "./courses.types";

export const learnerCoursesService = {
  home: () => unwrap(http.get<{ data: LearnerHomeResponse }>("/api/learn/home")),
  course: (id: string) => unwrap(http.get<{ data: LearnerCourseResponse }>(`/api/learn/courses/${id}`)),
  lesson: (id: string) => unwrap(http.get<{ data: LearnerLessonResponse }>(`/api/learn/lessons/${id}`)),
  saveProgress: (id: string, body: LessonProgressRequest) =>
    unwrap(http.post<{ data: { progress: LessonProgressDto; justCompleted: boolean } }>(`/api/learn/lessons/${id}/progress`, body)),
};
