import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "../reveal";

/** Section 2 — Before / after story, split full-width, joined by a drawn arrow. */
export function ProblemFix() {
  return (
    <section aria-labelledby="pf-title" className="relative bg-white">
      <h2 id="pf-title" className="sr-only">
        The problem and the fix
      </h2>
      <div className="grid lg:grid-cols-2">
        <div className="relative bg-[#f1efe9] px-5 py-16 sm:px-12 lg:py-24">
          <div className="grain absolute inset-0 opacity-80" aria-hidden />
          <div className="relative ml-auto max-w-lg">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-slate">Before</p>
            <p className="mt-4 font-display text-3xl font-bold leading-tight text-[#6d6a63] sm:text-4xl">
              Paper worksheets in a pile. Marking that waits until the weekend.
            </p>
            <ul className="mt-8 space-y-4 text-[17px] text-[#6d6a63]">
              <li className="border-l-2 border-[#cfcac0] pl-4">Lessons only happen when the tutor is in the room.</li>
              <li className="border-l-2 border-[#cfcac0] pl-4">A big box of everything, when you only needed one part.</li>
              <li className="border-l-2 border-[#cfcac0] pl-4">No easy way to see which topics are wobbly.</li>
            </ul>
          </div>
          <svg viewBox="0 0 120 60" className="absolute -right-12 top-1/2 z-10 hidden w-28 -translate-y-1/2 lg:block" aria-hidden>
            <path d="M4 34C30 10 70 8 104 30" stroke="var(--ink)" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M92 18l14 13-18 6" stroke="var(--ink)" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="relative overflow-hidden bg-primary px-5 py-16 text-white sm:px-12 lg:py-24">
          <div className="relative max-w-lg">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-sun">After</p>
            <p className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">
              Your child learns at home. Every test is marked in seconds. You see exactly where they are.
            </p>
            <ul className="mt-8 space-y-4 text-[17px] text-white/90">
              <li className="border-l-2 border-sun pl-4">Founder-led lessons, available any evening, on any tablet.</li>
              <li className="border-l-2 border-sun pl-4">One plan for one child, or one price for the whole family.</li>
              <li className="border-l-2 border-sun pl-4">Weak topics get revision, chosen for you, automatically.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}


const STOPS = [
  { n: "1", t: "Parent signs up", d: "Add your children, pick the Single or Family plan and start a free trial." },
  { n: "2", t: "Child learns", d: "Short videos with captions, printable workbooks and quizzes, on a tablet or laptop." },
  { n: "3", t: "Auto-marked", d: "Every answer is checked against a teacher-approved answer key in seconds." },
  { n: "4", t: "Parent sees results", d: "Scores by topic, what needs practice, and the revision we've set." },
];

/** Section 4 — One curving path with very large numerals. */
export function PathSteps() {
  return (
    <section aria-labelledby="path-title" className="relative overflow-hidden bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="path-title" className="max-w-xl font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            From checkout to “aha!”, in four stops.
          </h2>
          <Link href="/how-it-works" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
            The full walkthrough <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="relative mt-16">
          <svg
            viewBox="0 0 1200 420"
            preserveAspectRatio="none"
            className="absolute inset-0 hidden h-full w-full lg:block"
            aria-hidden
          >
            <path
              d="M40 80 C 260 0, 300 300, 520 240 S 820 40, 900 180 S 1100 420, 1180 300"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="3"
              strokeDasharray="2 12"
              strokeLinecap="round"
            />
          </svg>
          <ol className="relative grid gap-12 lg:grid-cols-4 lg:gap-6">
            {STOPS.map((s, i) => (
              <Reveal
                as="li"
                key={s.n}
                delay={i * 0.08}
                className={["lg:mt-0", "lg:mt-36", "lg:mt-6", "lg:mt-40"][i] + " flex gap-5 lg:flex-col lg:gap-2"}
              >
                <span
                  className={`font-display text-[5.5rem] font-extrabold leading-none tabular sm:text-[7rem] ${["text-primary", "text-coral-text", "text-mint", "text-sun"][i]}`}
                  aria-hidden
                >
                  {s.n}
                </span>
                <div className="pt-3 lg:pt-0">
                  <h3 className="font-display text-2xl font-bold text-ink">
                    <span className="sr-only">Step {s.n}: </span>
                    {s.t}
                  </h3>
                  <p className="mt-1.5 max-w-xs text-slate">{s.d}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
