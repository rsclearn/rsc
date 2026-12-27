"use client";
/**
 * Lesson editor: every lesson field, the child-facing lesson text (rich text), check questions,
 * the lesson's video (placeholder until its recording is ready) and its approval.
 */
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CheckCircle2, Info, Plus, Save, Trash2 } from "lucide-react";
import { Badge, Button, ConfirmDialog, ErrorState, Field, Input, Select, PageHeader, PageSkeleton, Switch, Textarea } from "@/components/ui";
import { Breadcrumbs } from "@/components/content/common";
import { RichTextEditor } from "@/components/content/rich-text-editor";
import { DELIVERY_LABELS, LESSON_DELIVERY } from "@/config/curriculum";
import { lessonFormSchema, type LessonFormOutput, type LessonFormValues } from "@/forms/admin/course.form";
import { adminCoursesService } from "@/services/admin/courses/courses.service";
import type { LessonDetailResponse, LessonDto } from "@/services/admin/courses/courses.types";
import { ApiError } from "@/services/http";
import { useApiData } from "@/lib/use-api";
import { showFormError } from "@/lib/form-errors";

export default function LessonEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApiData(() => adminCoursesService.lesson(id), [id]);
  if (loading) return <PageSkeleton rows={8} />;
  if (error || !data) {
    const missing = error instanceof ApiError && error.status === 404;
    return <ErrorState error={missing ? "This lesson was not found. It may have been deleted." : (error ?? "Could not load the lesson")} onRetry={missing ? undefined : reload} />;
  }
  return <LessonEditor key={data.lesson.id} data={data} />;
}

const toFormValues = (l: LessonDto): LessonFormValues => ({
  code: l.code,
  title: l.title,
  objectives: l.objectives,
  outcomes: l.outcomes,
  vocabulary: l.vocabulary.join(", "),
  durationMin: l.durationMin,
  delivery: l.delivery,
  videoCodes: l.videoCodes.join(", "),
  script: l.script,
  workedExamples: l.workedExamples,
  guidedPractice: l.guidedPractice,
  independentPractice: l.independentPractice,
  answerKey: l.answerKey,
  misconceptions: l.misconceptions,
  worksheetNote: l.worksheetNote,
  adultSupportNote: l.adultSupportNote,
  wordBank: l.wordBank,
  content: l.content,
  checkQuestions: l.checkQuestions,
  prerequisiteCodes: l.prerequisiteCodes.join(", "),
});

function LessonEditor({ data }: { data: LessonDetailResponse }) {
  const router = useRouter();
  const { course, strands, topics } = data;
  const [lesson, setLesson] = React.useState(data.lesson);
  const [topicId, setTopicId] = React.useState(lesson.topicId);
  const [approving, setApproving] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<LessonFormValues, unknown, LessonFormOutput>({
    resolver: zodResolver(lessonFormSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: toFormValues(lesson),
  });
  const questions = useFieldArray({ control, name: "checkQuestions" });
  const moved = topicId !== lesson.topicId;
  const unsaved = isDirty || moved;

  // Warn before leaving with unsaved changes.
  React.useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const topic = topics.find((t) => t.id === lesson.topicId);
  const strand = strands.find((s) => s.id === topic?.strandId);

  const onSubmit = async (values: LessonFormOutput) => {
    try {
      const saved = await adminCoursesService.updateLesson(lesson.id, { ...values, ...(moved ? { topicId } : {}) });
      setLesson(saved);
      setTopicId(saved.topicId);
      reset(toFormValues(saved));
      toast.success(moved ? "Lesson saved and moved" : "Lesson saved");
    } catch (error) {
      showFormError(error, setError);
    }
  };
  const onInvalid = (errs: FieldErrors<LessonFormValues>) => {
    toast.error("Please fix the highlighted fields");
    const first = Object.keys(errs)[0];
    document.getElementById(`lesson-${first}`)?.focus();
  };

  const toggleApproval = async (approved: boolean) => {
    setApproving(true);
    try {
      const saved = await adminCoursesService.setApproval(lesson.id, approved);
      setLesson((l) => ({ ...l, approved: saved.approved, approvedAt: saved.approvedAt }));
      toast.success(approved ? "Lesson approved" : "Lesson set to not approved");
    } catch (error) {
      showFormError(error);
    } finally {
      setApproving(false);
    }
  };

  const deleteLesson = async () => {
    setDeleting(true);
    try {
      await adminCoursesService.deleteLesson(lesson.id);
      toast.success("Lesson deleted");
      router.push(`/admin/courses/${course.id}`);
    } catch (error) {
      showFormError(error);
      setDeleting(false);
    }
  };

  const text = (name: TextField, label: string, rows = 4, hint?: string) => (
    <Field id={`lesson-${name}`} label={label} hint={hint} error={errors[name]?.message}>
      <Textarea rows={rows} {...register(name)} />
    </Field>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
      <Breadcrumbs
        items={[
          { href: "/admin/courses", label: "Courses & Lessons" },
          { href: `/admin/courses/${course.id}`, label: course.title },
          ...(strand ? [{ label: strand.title }] : []),
          ...(topic ? [{ label: topic.title }] : []),
        ]}
      />
      <PageHeader
        title={lesson.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm">{lesson.code}</span>
            <Badge tone={lesson.approved ? "success" : "neutral"}>{lesson.approved ? "Approved" : "Not approved"}</Badge>
            {unsaved && <Badge tone="warning">Unsaved changes</Badge>}
          </span>
        }
        actions={
          <>
            <Button type="button" variant="ghost" className="text-danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="size-4" aria-hidden /> Delete
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={!unsaved}>
              <Save className="size-4" aria-hidden /> Save changes
            </Button>
          </>
        }
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <Section title="Lesson">
            <Field id="lesson-title" label="Title" error={errors.title?.message}>
              <Input {...register("title")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="lesson-code" label="Code" error={errors.code?.message}>
                <Input className="font-mono uppercase" {...register("code")} />
              </Field>
              <Field id="lesson-durationMin" label="Minutes" hint="Whole lesson time" error={errors.durationMin?.message}>
                <Input type="number" min={1} max={180} {...register("durationMin")} />
              </Field>
              <Field id="lesson-topic" label="Change topic" hint={moved ? "Moves when you save" : undefined}>
                <Select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                  {strands.map((s) => (
                    <optgroup key={s.id} label={s.title}>
                      {topics
                        .filter((t) => t.strandId === s.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </Select>
              </Field>
            </div>
            {text("objectives", "Learning objectives", 3)}
            {text("outcomes", "Expected outcomes", 3)}
            <Field id="lesson-vocabulary" label="Key vocabulary" hint="Separate words with commas" error={errors.vocabulary?.message}>
              <Input {...register("vocabulary")} />
            </Field>
          </Section>

          <Section title="Lesson text for children" description="Shown under the video. Leave empty until it is written.">
            <Controller
              control={control}
              name="content"
              render={({ field, fieldState }) => (
                <div className="flex flex-col gap-1.5">
                  <RichTextEditor id="lesson-content" value={field.value} onChange={field.onChange} onBlur={field.onBlur} aria-invalid={!!fieldState.error} placeholder="Write the lesson text for children…" />
                  {fieldState.error && (
                    <p role="alert" className="text-[13px] font-medium text-danger">
                      {fieldState.error.message}
                    </p>
                  )}
                </div>
              )}
            />
          </Section>

          <Section title="Teaching" description="From the curriculum files. The script is for recording the video; children don't see it.">
            {text("script", "Teaching explanation and video script", 10)}
            {text("workedExamples", "Worked examples", 4)}
            {text("guidedPractice", "Guided practice", 3)}
            {text("independentPractice", "Independent practice", 3)}
            {text("answerKey", "Answer key", 3)}
            {text("misconceptions", "Common misconceptions", 3)}
          </Section>

          <Section title="Check questions" description="End-of-lesson questions. Automatic ones are marked by the app; human ones by an adult.">
            {!questions.fields.length && <p className="text-sm text-slate">No questions yet.</p>}
            <ol className="flex flex-col gap-6">
              {questions.fields.map((q, i) => (
                <li key={q.id} className="border-l-4 border-primary/20 pl-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-ink">Question {i + 1}</span>
                    <Button type="button" size="sm" variant="ghost" className="text-danger" onClick={() => questions.remove(i)} aria-label={`Remove question ${i + 1}`}>
                      <Trash2 className="size-4" aria-hidden /> Remove
                    </Button>
                  </div>
                  <div className="grid gap-3">
                    <Field id={`lesson-q${i}-question`} label="Question" error={errors.checkQuestions?.[i]?.question?.message}>
                      <Textarea rows={2} {...register(`checkQuestions.${i}.question`)} />
                    </Field>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field id={`lesson-q${i}-answer`} label="Answer">
                        <Input {...register(`checkQuestions.${i}.answer`)} />
                      </Field>
                      <Field id={`lesson-q${i}-marking`} label="Marking">
                        <Select {...register(`checkQuestions.${i}.marking`)}>
                          <option value="automatic">Automatic</option>
                          <option value="human">By an adult</option>
                        </Select>
                      </Field>
                    </div>
                    <Field id={`lesson-q${i}-feedback`} label="Feedback">
                      <Input {...register(`checkQuestions.${i}.feedback`)} />
                    </Field>
                    <Field id={`lesson-q${i}-rule`} label="Marking rule">
                      <Input {...register(`checkQuestions.${i}.markingRule`)} />
                    </Field>
                  </div>
                </li>
              ))}
            </ol>
            <div>
              <Button type="button" variant="outline" size="sm" onClick={() => questions.append({ question: "", answer: "", feedback: "", marking: "automatic", markingRule: "" })}>
                <Plus className="size-4" aria-hidden /> Add question
              </Button>
            </div>
          </Section>

          <Section title="Support">
            {text("worksheetNote", "Worksheet or activity", 3)}
            {text("adultSupportNote", "Adult support", 3)}
            {text("wordBank", "Word bank", 2)}
            <Field id="lesson-prerequisiteCodes" label="Prerequisites" hint="Codes of earlier lessons or strands, separated by commas" error={errors.prerequisiteCodes?.message}>
              <Input className="font-mono text-sm" {...register("prerequisiteCodes")} />
            </Field>
          </Section>
        </div>

        <aside className="flex flex-col gap-8 lg:sticky lg:top-24 lg:self-start">
          <section aria-labelledby="approval-title" className="rounded-[var(--radius-staff)] border border-line p-5">
            <h2 id="approval-title" className="font-display text-lg font-bold text-ink">
              Approval
            </h2>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-semibold text-ink">
                {lesson.approved && <CheckCircle2 className="size-5 text-mint-text" aria-hidden />}
                {lesson.approved ? "Approved" : "Not approved"}
              </span>
              <Switch checked={lesson.approved} onCheckedChange={toggleApproval} disabled={approving} label="Lesson approved" />
            </div>
            <p className="mt-2 text-sm text-slate">
              {lesson.approved && lesson.approvedAt
                ? `Approved on ${new Date(lesson.approvedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.`
                : "Children only see approved lessons."}
            </p>
          </section>

          <section aria-labelledby="video-title" className="rounded-[var(--radius-staff)] border border-line p-5">
            <h2 id="video-title" className="font-display text-lg font-bold text-ink">
              Video
            </h2>
            <video src={data.video.url} controls controlsList="nodownload" onContextMenu={(e) => e.preventDefault()} preload="metadata" className="mt-3 aspect-video w-full rounded-lg bg-ink" />
            {lesson.isPlaceholderVideo && (
              <p className="mt-2 flex gap-2 text-sm text-slate">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> Placeholder video. The lesson&apos;s own recording replaces it when it is ready.
              </p>
            )}
            <div className="mt-4 flex flex-col gap-4">
              <Field id="lesson-videoCodes" label="Video codes" hint="Separate codes with commas" error={errors.videoCodes?.message}>
                <Input className="font-mono text-sm" {...register("videoCodes")} />
              </Field>
              <Field id="lesson-delivery" label="Video type">
                <Select {...register("delivery")}>
                  {LESSON_DELIVERY.map((d) => (
                    <option key={d} value={d}>
                      {DELIVERY_LABELS[d]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this lesson?"
        body={`"${lesson.title}" (${lesson.code}) will be deleted permanently. This can't be undone.`}
        confirmLabel="Delete lesson"
        loading={deleting}
        onConfirm={deleteLesson}
      />
    </form>
  );
}

type TextField = "objectives" | "outcomes" | "script" | "workedExamples" | "guidedPractice" | "independentPractice" | "answerKey" | "misconceptions" | "worksheetNote" | "adultSupportNote" | "wordBank";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="border-b border-line pb-2">
        <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
        {description && <p className="text-sm text-slate">{description}</p>}
      </div>
      {children}
    </section>
  );
}
