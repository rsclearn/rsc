import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { JsonLd, breadcrumbLd } from "@/components/marketing/json-ld";
import { buttonVariants } from "@/components/ui/variants";
import { SUBJECT_LABELS } from "@/config/curriculum";
import { publicCourseOutline } from "@/server/lib/public-courses";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await publicCourseOutline(slug).catch(() => null);
  if (!data) return { title: "Course not found" };
  return {
    title: `${data.course.title} online course`,
    description: data.course.description || `${data.course.title}: short video lessons and practice for Year ${data.course.yearGroup}.`,
    alternates: { canonical: `/courses/${slug}` },
  };
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const data = await publicCourseOutline(slug);
  if (!data) notFound();
  const { course } = data;

  return (
    <>
      <section className="pb-10 pt-10 sm:pt-16">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <Link href="/courses" className="text-sm font-semibold text-primary hover:underline">
            ← All courses
          </Link>
          <p className="mt-4 text-sm font-bold uppercase tracking-[0.2em] text-primary">
            Year {course.yearGroup} · {SUBJECT_LABELS[course.subject]}
          </p>
          <h1 className="mt-2 font-display text-5xl font-extrabold leading-[1] tracking-tight text-ink sm:text-6xl">{course.title}</h1>
          {course.description && <p className="mt-5 max-w-2xl text-lg text-slate">{course.description}</p>}
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-ink">
            {[`${data.strands.length} areas of learning`, `${data.lessonCount} lessons`, "Short videos with practice", "Progress for parents"].map((f) => (
              <li key={f} className="flex items-center gap-2">
                <Check className="size-5 text-mint-text" aria-hidden /> {f}
              </li>
            ))}
          </ul>
          <Link href="/pricing" className={cn(buttonVariants({ size: "lg" }), "mt-8")}>
            Included in both plans <ArrowRight className="size-5" aria-hidden />
          </Link>
        </div>
      </section>

      <section aria-labelledby="outline-h" className="bg-white py-16">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <h2 id="outline-h" className="font-display text-3xl font-extrabold text-ink">
            What your child will learn
          </h2>
          <ol className="mt-8 flex flex-col gap-8">
            {data.strands.map((s, i) => (
              <li key={s.title}>
                <h3 className="font-display text-xl font-bold text-ink">
                  {i + 1}. {s.title}
                </h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {s.topics.map((t) => (
                    <li key={t.title} className="rounded-full bg-lavender px-3 py-1 text-sm text-ink ring-1 ring-line">
                      {t.title} <span className="text-slate">· {t.lessons} {t.lessons === 1 ? "lesson" : "lessons"}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Courses", path: "/courses" },
          { name: course.title, path: `/courses/${course.slug}` },
        ])}
      />
    </>
  );
}
