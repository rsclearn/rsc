/**
 * Seeds the curriculum (12 courses, their strands, topics and lessons) STRAIGHT INTO MONGODB, from the
 * client's platform JSON package. Fast (seconds); the app does not need to be running.
 *
 *   npm run db:seed:curriculum               → data from ../project-docs/…/platform-json-package
 *   npm run db:seed:curriculum -- --force    → also overwrites lessons that already exist with the client's text
 *
 * Creates exactly what the admin API would create: every body is validated with the API's own zod
 * schemas (course.form.ts), lesson text is sanitised the same way, and order, slug and colour follow the
 * same rules as the routes. To go through the API instead, use `npm run db:seed:curriculum:api`.
 *
 * Safe to run again: courses are matched by code, strands and topics by title, lessons by code.
 * Existing records are kept (admin edits are never overwritten without --force). Approval is never
 * changed: new lessons start as not approved, with the placeholder video and the client's video codes.
 */
import mongoose, { type Types } from "mongoose";
import { connectDB } from "@/server/db";
import { COURSE_COLOURS, PLACEHOLDER_VIDEO_KEY } from "@/config/curriculum";
import { courseCreateSchema, lessonCreateSchema, lessonUpdateSchema, strandCreateSchema, topicCreateSchema } from "@/forms/admin/course.form";
import { Course } from "@/server/models/course.model";
import { Lesson } from "@/server/models/lesson.model";
import { Strand } from "@/server/models/strand.model";
import { Topic } from "@/server/models/topic.model";
import { nextOrder, uniqueCourseSlug } from "@/server/lib/curriculum";
import { sanitizeRichText } from "@/server/lib/sanitize";
import { EXPECTED, lessonBody, readCourses, type CoursePlan } from "./curriculum-source";

const FORCE = process.argv.includes("--force");
const created = { courses: 0, strands: 0, topics: 0, lessons: 0, updatedLessons: 0 };

/** Validate with the API schema; the placeholder id stands in for the parent id the route checks. */
const PLACEHOLDER_ID = "000000000000000000000000";

function lessonFields(body: ReturnType<typeof lessonBody>, schema: typeof lessonCreateSchema | typeof lessonUpdateSchema) {
  const { topicId: _topicId, ...fields } = schema.parse({ topicId: PLACEHOLDER_ID, ...body });
  void _topicId;
  return { ...fields, ...(fields.content !== undefined ? { content: sanitizeRichText(fields.content) } : {}) };
}

async function seedCourse(plan: CoursePlan) {
  let course = await Course.findOne({ code: plan.code }).lean();
  if (!course) {
    const input = courseCreateSchema.parse({ code: plan.code, title: plan.title, yearGroup: plan.yearGroup, subject: plan.subject, description: plan.description });
    const order = await nextOrder("course");
    course = (
      await Course.create({ ...input, slug: await uniqueCourseSlug(input.title), colour: input.colour ?? COURSE_COLOURS[order % COURSE_COLOURS.length], order })
    ).toObject();
    created.courses++;
  }
  const courseId = course._id;

  const [strands, topics, lessons] = await Promise.all([
    Strand.find({ courseId }).lean(),
    Topic.find({ courseId }).lean(),
    Lesson.find({ courseId }).select("code topicId order").lean(),
  ]);
  const lessonIdByCode = new Map(lessons.map((l) => [l.code, l._id]));
  const maxOrder = (items: { order: number }[]) => items.reduce((m, x) => Math.max(m, x.order), -1);

  // Build everything in memory, then write each collection in one batch.
  const newStrands: { _id: Types.ObjectId; courseId: Types.ObjectId; title: string; order: number }[] = [];
  const newTopics: { _id: Types.ObjectId; courseId: Types.ObjectId; strandId: Types.ObjectId; title: string; order: number }[] = [];
  const newLessons: Record<string, unknown>[] = [];
  const updates: { id: Types.ObjectId; set: Record<string, unknown> }[] = [];

  let strandOrder = maxOrder(strands) + 1;
  for (const strandPlan of plan.strands) {
    let strandId = strands.find((s) => s.title === strandPlan.title)?._id;
    if (!strandId) {
      const input = strandCreateSchema.parse({ courseId: courseId.toString(), title: strandPlan.title });
      strandId = new mongoose.Types.ObjectId();
      newStrands.push({ _id: strandId, courseId, title: input.title, order: strandOrder++ });
    }
    const sid = strandId;

    let topicOrder = maxOrder(topics.filter((t) => t.strandId.equals(sid))) + 1;
    for (const topicPlan of strandPlan.topics) {
      let topicId = topics.find((t) => t.strandId.equals(sid) && t.title === topicPlan.title)?._id;
      if (!topicId) {
        const input = topicCreateSchema.parse({ strandId: sid.toString(), title: topicPlan.title });
        topicId = new mongoose.Types.ObjectId();
        newTopics.push({ _id: topicId, courseId, strandId: sid, title: input.title, order: topicOrder++ });
      }
      const tid = topicId;

      let lessonOrder = maxOrder(lessons.filter((l) => l.topicId.equals(tid))) + 1;
      for (const lesson of topicPlan.lessons) {
        const body = lessonBody(lesson);
        const existingId = lessonIdByCode.get(lesson.lesson_id.toUpperCase());
        if (!existingId) {
          newLessons.push({ ...lessonFields(body, lessonCreateSchema), courseId, strandId: sid, topicId: tid, order: lessonOrder++ });
        } else if (FORCE) {
          updates.push({ id: existingId, set: lessonFields(body, lessonUpdateSchema) });
        }
      }
    }
  }

  if (newStrands.length) await Strand.insertMany(newStrands);
  if (newTopics.length) await Topic.insertMany(newTopics);
  if (newLessons.length) await Lesson.insertMany(newLessons);
  if (updates.length) await Lesson.bulkWrite(updates.map((u) => ({ updateOne: { filter: { _id: u.id }, update: { $set: u.set } } })));
  created.strands += newStrands.length;
  created.topics += newTopics.length;
  created.lessons += newLessons.length;
  created.updatedLessons += updates.length;
  console.log(`  ${plan.code}  ${plan.title}`);
}

/** Counts what is in the database and compares with the release totals. */
async function verify(plans: CoursePlan[]) {
  const courses = await Course.find({ code: { $in: plans.map((p) => p.code) } }).select("_id").lean();
  const courseIds = courses.map((c) => c._id);
  const filter = { courseId: { $in: courseIds } };
  const [strands, topics, lessons, videoCodes, shared] = await Promise.all([
    Strand.countDocuments(filter),
    Topic.countDocuments(filter),
    Lesson.countDocuments(filter),
    Lesson.distinct("videoCodes", filter),
    Lesson.countDocuments({ ...filter, delivery: "recorded_shared" }),
  ]);
  const totals = { courses: courses.length, strands, topics, lessons, videoCodes: videoCodes.length, shared };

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
  const started = Date.now();
  const plans = readCourses();
  await connectDB();
  for (const model of [Course, Strand, Topic, Lesson]) await model.syncIndexes();
  console.log(`Seeding ${plans.length} courses into MongoDB${FORCE ? " (--force: existing lessons are overwritten)" : ""}`);
  for (const plan of plans) await seedCourse(plan);
  console.log(
    `\nCreated: ${created.courses} courses, ${created.strands} strands, ${created.topics} topics, ${created.lessons} lessons` +
      (FORCE ? `; updated ${created.updatedLessons} lessons` : ""),
  );
  // Lessons created before videos moved to S3 had a local placeholder URL: point them at the S3 placeholder.
  const moved = await Lesson.updateMany(
    { $or: [{ videoKey: { $exists: false } }, { videoKey: "" }] },
    { $set: { videoKey: PLACEHOLDER_VIDEO_KEY }, $unset: { videoUrl: 1 } },
    { strict: false },
  );
  if (moved.modifiedCount) console.log(`Video placeholder set on ${moved.modifiedCount} existing lessons`);
  await verify(plans);
  console.log(`\nDone in ${Math.round((Date.now() - started) / 1000)}s`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
