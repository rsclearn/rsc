"use client";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronsDownUp, ChevronsUpDown, Pencil, Search, Trash2 } from "lucide-react";
import { Button, ConfirmDialog, ErrorState, Figure, FigureRow, Input, Select, PageHeader, PageSkeleton } from "@/components/ui";
import { CourseTree, type LessonFilter } from "@/components/content/course-tree";
import { CourseFormDialog } from "@/components/content/course-form-dialog";
import { Breadcrumbs } from "@/components/content/common";
import { SUBJECT_LABELS } from "@/config/curriculum";
import { adminCoursesService } from "@/services/admin/courses/courses.service";
import { ApiError } from "@/services/http";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(() => adminCoursesService.tree(id), [id]);
  const [filter, setFilter] = React.useState<LessonFilter>("all");
  const [search, setSearch] = React.useState("");
  const [expandAll, setExpandAll] = React.useState<{ open: boolean; key: number }>();
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  if (loading) return <PageSkeleton rows={8} />;
  if (error || !data) {
    const missing = error instanceof ApiError && error.status === 404;
    return <ErrorState error={missing ? "This course was not found. It may have been deleted." : (error ?? "Could not load the course")} onRetry={missing ? undefined : reload} />;
  }
  const { course } = data;
  const empty = !data.strands.length && !data.topics.length && !data.lessons.length;

  const deleteCourse = async () => {
    setDeleting(true);
    try {
      await adminCoursesService.deleteCourse(course.id);
      toast.success("Course deleted");
      router.push("/admin/courses");
    } catch (e) {
      showFormError(e);
      setDeleting(false);
    }
  };

  return (
    <>
      <Breadcrumbs items={[{ href: "/admin", label: "Admin" }, { href: "/admin/courses", label: "Courses & Lessons" }, { label: course.title }]} />
      <PageHeader
        title={course.title}
        description={
          <>
            <span className="font-mono text-sm">{course.code}</span> · Year {course.yearGroup} · {SUBJECT_LABELS[course.subject]}
            {course.description && <span className="mt-1 block">{course.description}</span>}
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" aria-hidden /> Edit course
            </Button>
            <Button variant="ghost" onClick={() => setDeleteOpen(true)} className="text-danger">
              <Trash2 className="size-4" aria-hidden /> Delete
            </Button>
          </>
        }
      />
      <FigureRow className="mb-8 border-y border-line py-5">
        <Figure label="Strands" value={course.strandCount} />
        <Figure label="Topics" value={course.topicCount} />
        <Figure label="Lessons" value={course.lessonCount} />
        <Figure label="Approved" value={`${course.approvedCount} / ${course.lessonCount}`} tone={course.lessonCount && course.approvedCount === course.lessonCount ? "good" : "default"} />
        <Figure label="Lesson time" value={`${Math.round(course.totalMinutes / 6) / 10} h`} />
      </FigureRow>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search lessons by title or code" aria-label="Search lessons" className="pl-9" />
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value as LessonFilter)} aria-label="Filter lessons" className="w-48">
          <option value="all">All lessons</option>
          <option value="not-approved">Not approved</option>
          <option value="approved">Approved</option>
        </Select>
        <Button variant="ghost" size="sm" onClick={() => setExpandAll((e) => ({ open: true, key: (e?.key ?? 0) + 1 }))}>
          <ChevronsUpDown className="size-4" aria-hidden /> Expand all
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setExpandAll((e) => ({ open: false, key: (e?.key ?? 0) + 1 }))}>
          <ChevronsDownUp className="size-4" aria-hidden /> Collapse all
        </Button>
      </div>
      <p className="mb-3 text-sm text-slate">
        {filter !== "all" || search ? "Clear the search and filter to reorder." : "Drag to reorder, or use the arrow buttons with the keyboard. Use the switch to approve a lesson."}
      </p>
      <CourseTree tree={data} onChanged={reload} filter={filter} search={search} expandAll={expandAll} />

      <CourseFormDialog open={editOpen} onOpenChange={setEditOpen} course={course} onSaved={() => reload()} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={empty ? "Delete this course?" : "This course can't be deleted yet"}
        body={empty ? `"${course.title}" will be deleted permanently.` : "Only an empty course can be deleted. Delete its lessons, topics and strands first."}
        confirmLabel={empty ? "Delete course" : "OK"}
        tone={empty ? "danger" : "primary"}
        loading={deleting}
        onConfirm={empty ? deleteCourse : () => setDeleteOpen(false)}
      />
    </>
  );
}
