/**
 * Seeds the curriculum (12 courses, their strands, topics and lessons) THROUGH THE ADMIN API,
 * from the client's platform JSON package. The app must be running.
 *
 * Slow (about 30 minutes against Atlas). The direct seed (seed-curriculum.ts) creates the same records in seconds;
 * use this one to exercise the API end to end.
 *
 *   npm run db:seed:curriculum:api              → http://localhost:3000, data from ../project-docs/…/platform-json-package
 *   npm run db:seed:curriculum:api -- --force   → also overwrites lessons that already exist with the client's text
 *
 * Settings (environment):
 *   SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD   admin login (required)
 *   SEED_API_URL                             app URL (default http://localhost:3000)
 *   CURRICULUM_DIR                           folder with RSC_Year*_Curriculum_and_Lessons.json
 *
 * Safe to run again: courses are matched by code, strands and topics by title, lessons by code.
 * Existing records are kept (admin edits are never overwritten without --force). Approval is never
 * changed: new lessons start as not approved. Every lesson gets the shared placeholder video and keeps
 * the client's video codes. Fields the client files do not have stay empty.
 *
 * Imports only the platform JSON package (never the consolidated file, which would duplicate lessons).
 */
import { EXPECTED, lessonBody, readCourses, type CoursePlan } from "./curriculum-source";
import type { CourseSummaryDto, CourseTreeResponse, LessonDto, StrandDto, TopicDto } from "@/services/admin/courses/courses.types";

const BASE_URL = (process.env.SEED_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const FORCE = process.argv.includes("--force");


// ---------- A small API client with a cookie jar ----------

const jar = new Map<string, string>();

function keepCookies(res: Response) {
  for (const cookie of res.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const [name, ...value] = pair.split("=");
    jar.set(name.trim(), value.join("="));
  }
}

async function send(method: string, url: string, body?: unknown): Promise<Response> {
  const res = await fetch(BASE_URL + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      Origin: BASE_URL,
      "X-Requested-With": "XMLHttpRequest",
      Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  keepCookies(res);
  return res;
}

/** Calls the API; refreshes the session once when the 15-minute access token expires. */
async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res = await send(method, url, body);
  if (res.status === 401) {
    const refreshed = await send("POST", "/api/admin/auth/refresh");
    if (!refreshed.ok) throw new Error("The admin session ended. Run the seed again.");
    res = await send(method, url, body);
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => ({}))) as { data?: T; error?: { message?: string; fields?: Record<string, string> } };
  if (!res.ok) {
    const fields = json.error?.fields ? ` ${JSON.stringify(json.error.fields)}` : "";
    throw new Error(`${method} ${url} → ${res.status}: ${json.error?.message ?? "failed"}${fields}`);
  }
  return json.data as T;
}

async function login() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (in .env.local or the shell).");
  await api("POST", "/api/admin/auth/login", { email, password });
}

// ---------- Seeding ----------

const created = { courses: 0, strands: 0, topics: 0, lessons: 0, updatedLessons: 0 };

async function seedCourse(plan: CoursePlan, existing: CourseSummaryDto[]) {
  let course = existing.find((c) => c.code === plan.code);
  if (!course) {
    course = (
      await api<{ course: CourseSummaryDto }>("POST", "/api/admin/courses", {
        code: plan.code,
        title: plan.title,
        yearGroup: plan.yearGroup,
        subject: plan.subject,
        description: plan.description,
      })
    ).course;
    created.courses++;
  }

  const tree = await api<CourseTreeResponse>("GET", `/api/admin/courses/${course.id}`);
  const lessonsByCode = new Map(tree.lessons.map((l) => [l.code, l]));

  for (const strandPlan of plan.strands) {
    let strand = tree.strands.find((s) => s.title === strandPlan.title);
    if (!strand) {
      strand = (await api<{ strand: StrandDto }>("POST", "/api/admin/strands", { courseId: course.id, title: strandPlan.title })).strand;
      created.strands++;
    }
    for (const topicPlan of strandPlan.topics) {
      let topic = tree.topics.find((t) => t.strandId === strand.id && t.title === topicPlan.title);
      if (!topic) {
        topic = (await api<{ topic: TopicDto }>("POST", "/api/admin/topics", { strandId: strand.id, title: topicPlan.title })).topic;
        created.topics++;
      }
      for (const lesson of topicPlan.lessons) {
        const found = lessonsByCode.get(lesson.lesson_id.toUpperCase());
        if (!found) {
          await api<{ lesson: LessonDto }>("POST", "/api/admin/lessons", { topicId: topic.id, ...lessonBody(lesson) });
          created.lessons++;
        } else if (FORCE) {
          await api<{ lesson: LessonDto }>("PATCH", `/api/admin/lessons/${found.id}`, lessonBody(lesson));
          created.updatedLessons++;
        }
      }
    }
  }
  console.log(`  ${plan.code}  ${plan.title}`);
}

/** Reads everything back through the API and compares with the release totals. */
async function verify() {
  const courses = (await api<{ courses: CourseSummaryDto[] }>("GET", "/api/admin/courses")).courses.filter((c) => c.code.startsWith("RSC-"));
  const totals = { courses: courses.length, strands: 0, topics: 0, lessons: 0, videoCodes: 0, shared: 0 };
  const codes = new Set<string>();
  for (const c of courses) {
    const tree = await api<CourseTreeResponse>("GET", `/api/admin/courses/${c.id}`);
    totals.strands += tree.strands.length;
    totals.topics += tree.topics.length;
    totals.lessons += tree.lessons.length;
    tree.lessons.forEach((l) => l.videoCodes.forEach((v) => codes.add(v)));
  }
  totals.videoCodes = codes.size;
  // Shared lessons are counted from the source files (delivery is a lesson field, not in the tree rows).
  totals.shared = readCourses()
    .flatMap((p) => p.strands.flatMap((s) => s.topics.flatMap((t) => t.lessons)))
    .filter((l) => l.delivery === "recorded_shared").length;

  console.log("\nCheck:");
  let okAll = true;
  for (const key of Object.keys(EXPECTED) as (keyof typeof EXPECTED)[]) {
    const ok = totals[key] === EXPECTED[key];
    okAll &&= ok;
    console.log(`  ${ok ? "✓" : "✗"} ${key.padEnd(10)} ${totals[key]} (expected ${EXPECTED[key]})`);
  }
  if (!okAll) throw new Error("The curriculum in the database does not match the client's release.");
}

async function main() {
  const plans = readCourses();
  console.log(`Seeding ${plans.length} courses through ${BASE_URL}${FORCE ? " (--force: existing lessons are overwritten)" : ""}`);
  await login();
  const existing = (await api<{ courses: CourseSummaryDto[] }>("GET", "/api/admin/courses")).courses;
  for (const plan of plans) await seedCourse(plan, existing);
  console.log(
    `\nCreated: ${created.courses} courses, ${created.strands} strands, ${created.topics} topics, ${created.lessons} lessons` +
      (FORCE ? `; updated ${created.updatedLessons} lessons` : ""),
  );
  await verify();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
