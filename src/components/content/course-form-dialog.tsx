"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, Dialog, DialogContent, Field, Input, Select, Textarea } from "@/components/ui";
import { COURSE_YEAR_GROUPS, SUBJECTS, SUBJECT_LABELS } from "@/config/curriculum";
import { courseCreateSchema, type CourseCreateRequest, type CourseFormValues } from "@/forms/admin/course.form";
import { adminCoursesService } from "@/services/admin/courses/courses.service";
import type { CourseSummaryDto } from "@/services/admin/courses/courses.types";
import { showFormError } from "@/lib/form-errors";

/** Create a course, or edit one when `course` is given. */
export function CourseFormDialog({
  open,
  onOpenChange,
  course,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  course?: CourseSummaryDto;
  onSaved: (course: CourseSummaryDto) => void;
}) {
  const defaults = React.useMemo<CourseFormValues>(
    () => ({
      code: course?.code ?? "",
      title: course?.title ?? "",
      yearGroup: course?.yearGroup ?? 1,
      subject: course?.subject ?? "maths",
      description: course?.description ?? "",
    }),
    [course],
  );
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CourseFormValues, unknown, CourseCreateRequest>({
    resolver: zodResolver(courseCreateSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: defaults,
  });

  React.useEffect(() => {
    if (open) reset(defaults);
  }, [open, defaults, reset]);

  const onSubmit = async (values: CourseCreateRequest) => {
    try {
      const saved = course ? await adminCoursesService.updateCourse(course.id, values) : await adminCoursesService.createCourse(values);
      toast.success(course ? "Course saved" : "Course created");
      onSaved(saved);
      onOpenChange(false);
    } catch (error) {
      showFormError(error, setError);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={course ? "Edit course" : "New course"} description={course ? undefined : "Add strands, topics and lessons after creating it."}>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <Field id="course-title" label="Title" error={errors.title?.message}>
            <Input placeholder="Year 5 Maths" {...register("title")} />
          </Field>
          <Field id="course-code" label="Code" hint="Used in lesson codes, e.g. RSC-Y5-MAT" error={errors.code?.message}>
            <Input className="font-mono uppercase" placeholder="RSC-Y5-MAT" {...register("code")} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="course-year" label="Year group" error={errors.yearGroup?.message}>
              <Select {...register("yearGroup")}>
                {COURSE_YEAR_GROUPS.map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="course-subject" label="Subject" error={errors.subject?.message}>
              <Select {...register("subject")}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {SUBJECT_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field id="course-description" label="Description" error={errors.description?.message}>
            <Textarea rows={3} {...register("description")} />
          </Field>
          <Button type="submit" loading={isSubmitting}>
            {course ? "Save course" : "Create course"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
