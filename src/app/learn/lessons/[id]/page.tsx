"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Check, Target } from "lucide-react";
import { Mascot } from "@/components/brand";
import { Confetti, KidButton, KidError, KidLink, KidLoading } from "@/components/learner/kid-ui";
import { VideoPlayer } from "@/components/learner/video-player";
import { RICH_TEXT_CLASS } from "@/components/content/rich-text";
import { learnerCoursesService } from "@/services/learner/courses/courses.service";
import type { LessonProgressDto } from "@/services/learner/courses/courses.types";
import { useApiData } from "@/lib/use-api";
import { cn } from "@/lib/utils";

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApiData(() => learnerCoursesService.lesson(id), [id]);
  if (loading) return <KidLoading />;
  if (error || !data) return <KidError error={error ?? new Error("Not found")} onRetry={reload} />;
  // A new signed link (reload) remounts the player; a new lesson remounts everything.
  return <Lesson key={`${id}`} data={data} onReload={reload} />;
}

function Lesson({ data, onReload }: { data: NonNullable<Awaited<ReturnType<typeof learnerCoursesService.lesson>>>; onReload: () => void }) {
  const { lesson, course, topic, video } = data;
  const [progress, setProgress] = React.useState<LessonProgressDto>(data.progress);
  const [celebrate, setCelebrate] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const durationRef = React.useRef(data.progress.durationSec);
  // The resume point is read once, so saving progress doesn't move the video.
  const [startAt] = React.useState(data.progress.positionSec);

  const save = React.useCallback(
    async (body: { positionSec: number; durationSec: number; ended?: boolean; completed?: boolean }) => {
      durationRef.current = body.durationSec || durationRef.current;
      try {
        const r = await learnerCoursesService.saveProgress(lesson.id, body);
        setProgress(r.progress);
        if (r.justCompleted) {
          setCelebrate(true);
          setTimeout(() => setCelebrate(false), 2200);
        }
      } catch {
        /* progress is saved again a few seconds later */
      }
    },
    [lesson.id],
  );

  const onProgress = React.useCallback((positionSec: number, durationSec: number) => void save({ positionSec, durationSec }), [save]);
  const onEnded = React.useCallback((durationSec: number) => void save({ positionSec: durationSec, durationSec, ended: true }), [save]);

  const markDone = async () => {
    setBusy(true);
    await save({ positionSec: 0, durationSec: durationRef.current || lesson.durationMin * 60, completed: true });
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-8">
      <Confetti show={celebrate} />
      <div>
        <Link href={`/learn/courses/${course.id}`} className="inline-flex min-h-12 items-center gap-2 text-lg font-semibold text-slate hover:text-ink">
          <ArrowLeft className="size-5" aria-hidden /> {course.title}
        </Link>
        <p className="mt-1 text-lg font-semibold text-primary">
          {topic.title} · Lesson {data.position.index} of {data.position.total}
        </p>
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">{lesson.title}</h1>
        {lesson.objectives && (
          <p className="mt-3 inline-flex max-w-3xl items-start gap-2 rounded-2xl bg-primary-soft px-4 py-2 text-xl font-semibold text-primary">
            <Target className="mt-1 size-6 shrink-0" aria-hidden /> {lesson.objectives}
          </p>
        )}
      </div>

      <VideoPlayer key={video.url} src={video.url} title={lesson.title} startAt={startAt} onProgress={onProgress} onEnded={onEnded} onRetry={onReload} />

      {lesson.vocabulary.length > 0 && (
        <section aria-labelledby="words-h">
          <h2 id="words-h" className="text-sm font-bold uppercase tracking-wider text-slate">
            Key words
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {lesson.vocabulary.map((w) => (
              <li key={w} className="rounded-full bg-white px-4 py-2 text-lg font-semibold text-ink shadow-[0_3px_0_0_#e3e2f1]">
                {w}
              </li>
            ))}
          </ul>
        </section>
      )}

      {lesson.content && (
        <section aria-labelledby="lesson-notes" className="rounded-[var(--radius-blob)] bg-white p-5 shadow-[var(--shadow-lift)] sm:p-8">
          <h2 id="lesson-notes" className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate">
            <BookOpen className="size-5" aria-hidden /> Lesson notes
          </h2>
          {/* Sanitised on the server when the admin saves it. */}
          <div className={cn("max-w-3xl text-lg", RICH_TEXT_CLASS)} dangerouslySetInnerHTML={{ __html: lesson.content }} />
        </section>
      )}

      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        {progress.completed ? (
          <p className="flex items-center gap-3 text-2xl font-bold text-mint-text" role="status">
            <span className="grid size-14 place-items-center rounded-full bg-mint text-white">
              <Check className="size-8" strokeWidth={3} aria-hidden />
            </span>
            Lesson done. Brilliant!
          </p>
        ) : (
          <>
            <KidButton tone="mint" onClick={markDone} disabled={busy} className="min-h-16 px-10 text-2xl">
              <Check className="size-7" strokeWidth={3} aria-hidden /> Mark as done
            </KidButton>
            {progress.pct > 0 && <p className="text-lg font-semibold text-slate">{progress.pct}% watched</p>}
          </>
        )}
        {celebrate && <Mascot mood="wave" className="w-24 animate-pop" />}
      </div>

      <nav aria-label="Other lessons" className="flex flex-col gap-4 border-t-2 border-dashed border-[#dcdbf0] pt-8 sm:flex-row sm:flex-wrap">
        {data.prev && (
          <KidLink href={`/learn/lessons/${data.prev.id}`} tone="white">
            <ArrowLeft className="size-6" aria-hidden /> Back: {data.prev.title}
          </KidLink>
        )}
        {data.next ? (
          <KidLink href={`/learn/lessons/${data.next.id}`} tone="primary" className="sm:ml-auto">
            Next: {data.next.title} <ArrowRight className="size-6" aria-hidden />
          </KidLink>
        ) : (
          <KidLink href={`/learn/courses/${course.id}`} tone="primary" className="sm:ml-auto">
            Back to the course <ArrowRight className="size-6" aria-hidden />
          </KidLink>
        )}
      </nav>
    </div>
  );
}
