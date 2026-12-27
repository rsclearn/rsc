/**
 * Reads the client's platform JSON package and turns it into course plans and lesson bodies in the
 * exact shape the admin API takes. Shared by both curriculum seeds, so they create identical records.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CheckQuestionDto } from "@/services/admin/courses/courses.types";

export const DATA_DIR = path.resolve(process.env.CURRICULUM_DIR ?? "../project-docs/courses/source/handover-zip/platform-json-package");

/** Exact totals of the 2026-12-10 release. A seed fails if the database does not match. */
export const EXPECTED = { courses: 12, strands: 101, topics: 313, lessons: 709, videoCodes: 617, shared: 92 };

// ---------- The client's files ----------

interface ClientAssessment {
  question: string;
  answer?: string;
  feedback?: string;
  marking?: string;
  marking_rule?: string;
}
export interface ClientLesson {
  lesson_id: string;
  year: number;
  subject: string;
  domain: string;
  unit: string;
  title: string;
  sequence_index: number;
  learning_objectives?: string;
  expected_outcomes?: string;
  key_vocabulary?: string[];
  duration_minutes?: number;
  delivery?: string;
  video_ids?: string[];
  teaching_explanation_and_video_script?: string;
  worked_examples?: string;
  guided_practice?: string;
  independent_practice?: string;
  independent_practice_answer_key?: string;
  common_misconceptions?: string;
  assessment?: ClientAssessment[];
  supporting_worksheet_or_activity?: string;
  human_participation?: string;
  word_bank?: string | string[];
  prerequisite_strand_ids?: string[];
}
interface ClientFile {
  metadata: { year_group: string; subject: string };
  lessons: ClientLesson[];
}

export interface CoursePlan {
  code: string;
  title: string;
  yearGroup: number;
  subject: "maths" | "english";
  description: string;
  strands: { title: string; topics: { title: string; lessons: ClientLesson[] }[] }[];
}

export function readCourses(): CoursePlan[] {
  const files = readdirSync(DATA_DIR).filter((f) => /^RSC_Year\d_(English|Maths)_Curriculum_and_Lessons\.json$/.test(f));
  if (files.length !== EXPECTED.courses) throw new Error(`Expected ${EXPECTED.courses} course files in ${DATA_DIR}, found ${files.length}.`);

  const plans = files.map((file): CoursePlan => {
    const data = JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8")) as ClientFile;
    const lessons = [...data.lessons].sort((a, b) => a.sequence_index - b.sequence_index);
    const year = lessons[0].year;
    const subject = /english/i.test(data.metadata.subject) ? "english" : "maths";
    const label = subject === "english" ? "English" : "Maths";

    // Strands (client "domain") and topics (client "unit") in the order they first appear.
    const strands: CoursePlan["strands"] = [];
    for (const lesson of lessons) {
      let strand = strands.find((s) => s.title === lesson.domain.trim());
      if (!strand) strands.push((strand = { title: lesson.domain.trim(), topics: [] }));
      let topic = strand.topics.find((t) => t.title === lesson.unit.trim());
      if (!topic) strand.topics.push((topic = { title: lesson.unit.trim(), lessons: [] }));
      topic.lessons.push(lesson);
    }
    return {
      code: lessons[0].lesson_id.split("-").slice(0, 3).join("-"),
      title: `Year ${year} ${label}`,
      yearGroup: year,
      subject,
      description: `Year ${year} ${label} for the national curriculum in England, taught through short videos, worked examples and practice.`,
      strands,
    };
  });
  return plans.sort((a, b) => a.yearGroup - b.yearGroup || (a.subject === "maths" ? -1 : 1));
}

/** The lesson fields the API takes, from one client lesson. Missing fields stay empty. */
export function lessonBody(l: ClientLesson) {
  const checkQuestions: CheckQuestionDto[] = (l.assessment ?? [])
    .filter((a) => a.question?.trim())
    .map((a) => ({
      question: a.question.trim(),
      answer: a.answer ?? "",
      feedback: a.feedback ?? "",
      marking: a.marking === "human" ? "human" : "automatic",
      markingRule: a.marking_rule ?? "",
    }));
  return {
    code: l.lesson_id,
    title: l.title.trim(),
    objectives: l.learning_objectives ?? "",
    outcomes: l.expected_outcomes ?? "",
    vocabulary: l.key_vocabulary ?? [],
    durationMin: l.duration_minutes ?? 20,
    delivery: l.delivery === "recorded_shared" ? "recorded_shared" : "recorded_dedicated",
    videoCodes: l.video_ids ?? [],
    script: l.teaching_explanation_and_video_script ?? "",
    workedExamples: l.worked_examples ?? "",
    guidedPractice: l.guided_practice ?? "",
    independentPractice: l.independent_practice ?? "",
    answerKey: l.independent_practice_answer_key ?? "",
    misconceptions: l.common_misconceptions ?? "",
    worksheetNote: l.supporting_worksheet_or_activity ?? "",
    adultSupportNote: l.human_participation ?? "",
    wordBank: Array.isArray(l.word_bank) ? l.word_bank.join(", ") : (l.word_bank ?? ""),
    checkQuestions,
    prerequisiteCodes: l.prerequisite_strand_ids ?? [],
  };
}
