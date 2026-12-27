"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, FolderPlus } from "lucide-react";
import { Button, EmptyState, ErrorState, PageHeader, PageSkeleton, Progress } from "@/components/ui";
import { CourseFormDialog } from "@/components/content/course-form-dialog";
import { SUBJECT_LABELS } from "@/config/curriculum";
import { adminCoursesService } from "@/services/admin/courses/courses.service";
import type { CourseSummaryDto } from "@/services/admin/courses/courses.types";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";

export default function CoursesPage() {
  const { data, error, loading, reload } = useApiData(adminCoursesService.list);
  const [newOpen, setNewOpen] = React.useState(false);
  const [order, setOrder] = React.useState<string[] | null>(null);

  if (loading) return <PageSkeleton rows={8} />;
  if (error || !data) return <ErrorState error={error ?? "Could not load the courses"} onRetry={reload} />;

  const ids = order && order.length === data.length ? order : data.map((c) => c.id);
  const courses = ids.map((id) => data.find((c) => c.id === id)).filter((c): c is CourseSummaryDto => !!c);
  const totals = courses.reduce((t, c) => ({ lessons: t.lessons + c.lessonCount, approved: t.approved + c.approvedCount }), { lessons: 0, approved: 0 });

  const move = async (id: string, delta: number) => {
    const next = [...ids];
    const from = next.indexOf(id);
    const to = from + delta;
    if (to < 0 || to >= next.length) return;
    next.splice(to, 0, next.splice(from, 1)[0]);
    setOrder(next);
    try {
      await adminCoursesService.reorder({ kind: "course", ids: next });
      toast.success(`Moved ${delta < 0 ? "up" : "down"}`);
    } catch (e) {
      setOrder(null);
      showFormError(e);
    } finally {
      reload();
    }
  };

  return (
    <>
      <PageHeader
        title="Courses & Lessons"
        description={`${courses.length} courses · ${totals.lessons} lessons · ${totals.approved} approved. Open a course to edit its strands, topics and lessons.`}
        actions={
          <Button onClick={() => setNewOpen(true)}>
            <FolderPlus className="size-4" aria-hidden /> New course
          </Button>
        }
      />
      {!courses.length ? (
        <EmptyState title="No courses yet" body="Create the first course, or run the curriculum seed." />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {courses.map((c, i) => (
            <li key={c.id} className="group flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
              <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: c.colour }} />
              <div className="min-w-0 flex-1">
                <Link href={`/admin/courses/${c.id}`} className="font-display text-lg font-bold text-ink hover:text-primary hover:underline">
                  {c.title}
                </Link>
                <div className="text-sm text-slate">
                  <span className="font-mono text-xs">{c.code}</span> · Year {c.yearGroup} · {SUBJECT_LABELS[c.subject]} · {c.strandCount} strands · {c.topicCount} topics ·{" "}
                  {c.lessonCount} lessons · {Math.round(c.totalMinutes / 6) / 10} h
                </div>
              </div>
              <div className="w-48">
                <div className="mb-1 flex justify-between text-xs text-slate">
                  <span>Approved</span>
                  <span className="tabular">
                    {c.approvedCount} / {c.lessonCount}
                  </span>
                </div>
                <Progress value={c.lessonCount ? (c.approvedCount / c.lessonCount) * 100 : 0} tone="mint" label={`${c.approvedCount} of ${c.lessonCount} lessons approved`} />
              </div>
              <span className="flex opacity-60 group-focus-within:opacity-100 group-hover:opacity-100">
                <button type="button" onClick={() => move(c.id, -1)} disabled={i === 0} aria-label={`Move ${c.title} up`} className="rounded p-1.5 hover:bg-lavender disabled:opacity-30">
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(c.id, 1)}
                  disabled={i === courses.length - 1}
                  aria-label={`Move ${c.title} down`}
                  className="rounded p-1.5 hover:bg-lavender disabled:opacity-30"
                >
                  <ArrowDown className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <CourseFormDialog open={newOpen} onOpenChange={setNewOpen} onSaved={() => reload()} />
    </>
  );
}
