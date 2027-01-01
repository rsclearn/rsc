"use client";
import * as React from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { Mascot } from "@/components/brand";
import { courseTintFor, KidError, KidLink, KidLoading } from "@/components/learner/kid-ui";
import { learnerCoursesService } from "@/services/learner/courses/courses.service";
import { useApiData } from "@/lib/use-api";
import { cn } from "@/lib/utils";

export default function LearnHomePage() {
  const { data, error, loading, reload } = useApiData(learnerCoursesService.home);
  if (loading) return <KidLoading />;
  if (error || !data) return <KidError error={error ?? new Error("Not found")} onRetry={reload} />;
  const { continue: next, courses } = data;

  // The family's plan doesn't cover this child (no plan, paused, ended, or not added to the plan).
  if (!data.access.allowed) {
    return (
      <section aria-labelledby="locked-h" className="mx-auto flex max-w-xl flex-col items-center py-10 text-center">
        <Mascot mood="think" className="w-40" />
        <h1 id="locked-h" className="mt-4 text-4xl font-bold">
          Hi {data.child.nickname}!
        </h1>
        <p className="mt-3 text-2xl text-slate">{data.access.message}</p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <h1 className="sr-only">My Learning</h1>

      {/* Giant Continue banner */}
      <section aria-labelledby="continue-h" className="relative isolate overflow-hidden rounded-[2.5rem] bg-primary px-6 pb-8 pt-8 text-white sm:px-10 sm:pb-10 sm:pt-10">
        <div aria-hidden className="absolute -right-16 -top-20 -z-10 size-72 rounded-[45%_55%_40%_60%] bg-coral/90" />
        <div aria-hidden className="absolute -bottom-24 right-40 -z-10 size-56 rounded-full bg-sun/90" />
        <div aria-hidden className="absolute bottom-6 left-1/2 -z-10 size-10 rounded-full bg-sky" />
        <Mascot mood="wave" className="absolute -bottom-3 right-2 hidden w-40 sm:block md:w-48" />
        <p className="text-lg font-semibold text-white/80">{next?.started ? "Continue where you left off" : `Hi ${data.child.nickname}! Ready for your next lesson?`}</p>
        {next ? (
          <>
            <h2 id="continue-h" className="mt-2 max-w-xl text-4xl font-bold leading-tight sm:text-5xl">
              {next.lessonTitle}
            </h2>
            <p className="mt-2 text-lg text-white/80">
              {next.courseTitle} · {next.topicTitle}
            </p>
            <KidLink href={`/learn/lessons/${next.lessonId}`} tone="white" className="mt-7">
              <Play className="size-6 fill-current" aria-hidden /> {next.started ? "Keep watching" : "Start lesson"}
            </KidLink>
          </>
        ) : (
          <>
            <h2 id="continue-h" className="mt-2 max-w-xl text-4xl font-bold leading-tight sm:text-5xl">
              Ready when you are!
            </h2>
            <p className="mt-2 max-w-md text-lg text-white/85">There are no lessons for you yet. Ask your grown-up to check back soon.</p>
          </>
        )}
      </section>

      {/* Progress per course on curvy paths */}
      {courses.length > 0 && (
        <section aria-labelledby="paths-h">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="paths-h" className="text-3xl font-bold">
              My learning paths
            </h2>
            <Link href="/learn/courses" className="text-lg font-semibold text-primary hover:underline">
              All courses
            </Link>
          </div>
          <ul className="mt-6 flex flex-col gap-10">
            {courses.slice(0, 4).map((c, i) => (
              <li key={c.id}>
                <CoursePath href={`/learn/courses/${c.id}`} title={c.title} done={c.completedCount} total={c.lessonCount} pct={c.pct} tint={courseTintFor(c.colour, i)} flip={i % 2 === 1} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CoursePath({
  href,
  title,
  done,
  total,
  pct,
  tint,
  flip,
}: {
  href: string;
  title: string;
  done: number;
  total: number;
  pct: number;
  tint: ReturnType<typeof courseTintFor>;
  flip: boolean;
}) {
  const d = flip ? "M10 60 C 120 0, 220 110, 330 50 S 520 10, 590 55" : "M10 50 C 110 100, 230 0, 330 55 S 510 100, 590 40";
  return (
    <Link href={href} className="group block" aria-label={`${title}: ${done} of ${total} lessons done`}>
      <div className={cn("flex items-baseline justify-between gap-3", flip && "sm:flex-row-reverse")}>
        <span className="text-2xl font-bold group-hover:underline">{title}</span>
        <span className={cn("text-lg font-bold tabular", tint.text)}>
          {done}/{total} lessons
        </span>
      </div>
      <svg viewBox="0 0 600 110" className="mt-1 h-20 w-full sm:h-24" aria-hidden preserveAspectRatio="none">
        <path d={d} fill="none" stroke="#e3e2f1" strokeWidth="14" strokeLinecap="round" />
        <path
          d={d}
          fill="none"
          className={cn(tint.text)}
          stroke="currentColor"
          strokeWidth="14"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.max(pct, 1)} 100`}
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
      </svg>
    </Link>
  );
}
