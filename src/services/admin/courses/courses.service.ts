import { http, unwrap } from "@/services/http";
import type {
  CourseCreateRequest,
  CourseUpdateRequest,
  LessonCreateRequest,
  LessonUpdateRequest,
  ReorderRequest,
  StrandCreateRequest,
  TopicCreateRequest,
  TopicUpdateRequest,
} from "@/forms/admin/course.form";
import type {
  CourseSummaryDto,
  CourseTreeResponse,
  LessonDetailResponse,
  LessonDto,
  StrandDto,
  TopicDto,
} from "./courses.types";

export const adminCoursesService = {
  list: () => unwrap(http.get<{ data: { courses: CourseSummaryDto[] } }>("/api/admin/courses")).then((r) => r.courses),
  tree: (id: string) => unwrap(http.get<{ data: CourseTreeResponse }>(`/api/admin/courses/${id}`)),
  createCourse: (body: CourseCreateRequest) =>
    unwrap(http.post<{ data: { course: CourseSummaryDto } }>("/api/admin/courses", body)).then((r) => r.course),
  updateCourse: (id: string, body: CourseUpdateRequest) =>
    unwrap(http.patch<{ data: { course: CourseSummaryDto } }>(`/api/admin/courses/${id}`, body)).then((r) => r.course),
  deleteCourse: (id: string) => http.delete(`/api/admin/courses/${id}`).then(() => undefined),

  createStrand: (body: StrandCreateRequest) =>
    unwrap(http.post<{ data: { strand: StrandDto } }>("/api/admin/strands", body)).then((r) => r.strand),
  renameStrand: (id: string, title: string) =>
    unwrap(http.patch<{ data: { strand: StrandDto } }>(`/api/admin/strands/${id}`, { title })).then((r) => r.strand),
  deleteStrand: (id: string) => http.delete(`/api/admin/strands/${id}`).then(() => undefined),

  createTopic: (body: TopicCreateRequest) =>
    unwrap(http.post<{ data: { topic: TopicDto } }>("/api/admin/topics", body)).then((r) => r.topic),
  updateTopic: (id: string, body: TopicUpdateRequest) =>
    unwrap(http.patch<{ data: { topic: TopicDto } }>(`/api/admin/topics/${id}`, body)).then((r) => r.topic),
  deleteTopic: (id: string) => http.delete(`/api/admin/topics/${id}`).then(() => undefined),

  lesson: (id: string) => unwrap(http.get<{ data: LessonDetailResponse }>(`/api/admin/lessons/${id}`)),
  createLesson: (body: LessonCreateRequest) =>
    unwrap(http.post<{ data: { lesson: LessonDto } }>("/api/admin/lessons", body)).then((r) => r.lesson),
  updateLesson: (id: string, body: LessonUpdateRequest) =>
    unwrap(http.patch<{ data: { lesson: LessonDto } }>(`/api/admin/lessons/${id}`, body)).then((r) => r.lesson),
  setApproval: (id: string, approved: boolean) =>
    unwrap(http.patch<{ data: { lesson: LessonDto } }>(`/api/admin/lessons/${id}/approval`, { approved })).then((r) => r.lesson),
  deleteLesson: (id: string) => http.delete(`/api/admin/lessons/${id}`).then(() => undefined),

  reorder: (body: ReorderRequest) => http.post("/api/admin/curriculum/reorder", body).then(() => undefined),
};
