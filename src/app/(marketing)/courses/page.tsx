import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Scribble } from "@/components/brand";
import { JsonLd, breadcrumbLd } from "@/components/marketing/json-ld";
import { Blob } from "@/components/marketing/mockups";
import { buttonVariants } from "@/components/ui/variants";
import { SUBJECT_LABELS } from "@/config/curriculum";
import { listPublicCourses } from "@/server/lib/public-courses";
import { cn } from "@/lib/utils";

// Courses are managed in the admin panel, so the page is built on each request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Maths and English Courses for Years 1 to 6",
  description: "Maths and English courses for every primary year group, Years 1 to 6, following the national curriculum for England. Short video lessons and practice.",
  alternates: { canonical: "/courses" },
};

export default async function CoursesPage() {
  const courses = await listPublicCourses();
  const years = [...new Set(courses.map((c) => c.yearGroup))].sort((a, b) => a - b);

  return (
    <>
      <section className="relative overflow-hidden pb-10 pt-10 sm:pt-16">
        <Blob variant={2} color="var(--sun)" className="absolute -right-32 -top-32 -z-0 w-[26rem] opacity-60" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">The courses</p>
          <h1 className="mt-3 max-w-3xl font-display text-5xl font-extrabold leading-[1] tracking-tight text-ink sm:text-6xl">
            Maths and English for{" "}
            <span className="relative inline-block">
              every year
              <Scribble className="absolute -bottom-1 left-0" color="var(--primary)" />
            </span>
            .
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate">
            Years 1 to 6, following the national curriculum for England. Every plan includes Maths and English for your child&apos;s year group.
          </p>
        </div>
      </section>

      <section aria-label="Courses by year" className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        {!courses.length && <p className="text-slate">Courses will be listed here soon.</p>}
        <div className="flex flex-col gap-12">
          {years.map((y) => (
            <div key={y}>
              <h2 className="font-display text-3xl font-extrabold text-ink">Year {y}</h2>
              <ul className="mt-5 grid gap-5 md:grid-cols-2">
                {courses
                  .filter((c) => c.yearGroup === y)
                  .map((c) => (
                    <li key={c.slug}>
                      <Link href={`/courses/${c.slug}`} className="group flex h-full flex-col rounded-[1.5rem] bg-white p-6 ring-1 ring-line transition-shadow hover:shadow-[var(--shadow-lift)]">
                        <span className="text-sm font-bold uppercase tracking-wide" style={{ color: c.colour }}>
                          {SUBJECT_LABELS[c.subject]}
                        </span>
                        <span className="mt-1 font-display text-2xl font-bold text-ink group-hover:text-primary">{c.title}</span>
                        <span className="mt-2 flex-1 text-slate">{c.description}</span>
                        <span className="mt-4 text-sm text-slate">
                          {c.strandCount} areas · {c.topicCount} topics · {c.lessonCount} lessons
                        </span>
                        <span className="mt-3 inline-flex items-center gap-1 font-semibold text-primary">
                          See what&apos;s inside <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="max-w-2xl font-display text-2xl font-bold text-ink">One plan for one child, or one price for the whole family.</p>
          <Link href="/pricing" className={cn(buttonVariants({ size: "lg" }))}>
            See the plans <ArrowRight className="size-5" aria-hidden />
          </Link>
        </div>
      </section>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Courses", path: "/courses" }])} />
    </>
  );
}
