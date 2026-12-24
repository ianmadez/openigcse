import { getWrittenPractice, type WrittenQuestion } from "@/lib/data/written-practice";
import { getCheckpoints, type Checkpoint } from "@/lib/data/questions";
import { getLessonNote, type LessonNoteView } from "@/lib/data/lesson-notes";
import { getExamQuestions, type ExamQuestion } from "@/lib/data/exam-questions";
import { getCommandMeanings, getCourses } from "@/lib/data/course";
import { getPassagesForObjective, type ObjectivePassage } from "@/lib/data/objective-passages";
import type { SubjectCurriculum, SubjectResource } from "@/lib/data/curriculum";
import type { CourseLesson, CourseUnit } from "@/lib/planning/course";
import { lessonPlan, taskFor, type LessonPlan } from "@/lib/planning/lesson";
import { reflow, type TextBlock } from "@/lib/lesson/reflow";
import { createServerClientInstance } from "@/lib/supabase/server";

/**
 * Everything one lesson page needs (teaching plan: Khan-style lessons). Read on the session client, so RLS decides
 * what is visible: the household's own passages and page images, the learner's own mastery.
 */

export type PassageView = ObjectivePassage & {
  /** Signed URLs for each page image, in page order; empty when the passage shows as text. */
  images: Array<{ page: number; url: string }>;
  /** The extracted text, reflowed and cleaned of OCR noise, for passages shown as text. */
  blocks: TextBlock[];
};

export type LessonPage = {
  subject: Pick<SubjectCurriculum, "subjectCode" | "subjectName" | "slug">;
  unit: Pick<CourseUnit, "number" | "name" | "code">;
  lesson: CourseLesson;
  total: number;
  previous: Pick<CourseLesson, "objectiveCode" | "text" | "number"> | null;
  next: Pick<CourseLesson, "objectiveCode" | "text" | "number"> | null;
  commandMeaning: string | null;
  plan: LessonPlan;
  /** What to do on paper for this command word, without repeating the syllabus text. */
  task: string;
  videos: SubjectResource[];
  read: PassageView[];
  practice: PassageView[];
  checkpoints: Checkpoint[];
  note: LessonNoteView | null;
  examQuestions: ExamQuestion[];
  written: WrittenQuestion[];
};

const IMAGE_TTL_SECONDS = 60 * 60;

async function withImages(passages: ObjectivePassage[], householdId: string): Promise<PassageView[]> {
  const paths = passages.flatMap((p) =>
    p.hasPageImages
      ? Array.from({ length: p.pageEnd - p.pageStart + 1 }, (_, i) => `${householdId}/${p.bookSha256.slice(0, 16)}/${p.pageStart + i}.webp`)
      : [],
  );
  const urls = new Map<string, string>();
  if (paths.length) {
    const supabase = await createServerClientInstance();
    const { data } = await supabase.storage.from("library").createSignedUrls(paths, IMAGE_TTL_SECONDS);
    for (const row of data ?? []) if (row.path && row.signedUrl) urls.set(row.path, row.signedUrl);
  }
  return passages.map((p) => {
    const images = p.hasPageImages
      ? Array.from({ length: p.pageEnd - p.pageStart + 1 }, (_, i) => {
          const page = p.pageStart + i;
          return { page, url: urls.get(`${householdId}/${p.bookSha256.slice(0, 16)}/${page}.webp`) ?? "" };
        }).filter((image) => image.url)
      : [];
    return { ...p, images, blocks: images.length ? [] : reflow(p.excerpt) };
  })
    // A parent's pin leads; then page images, which read best; otherwise keep the ranking.
    .sort(
      (a, b) =>
        Number(b.status === "pinned") - Number(a.status === "pinned") ||
        Number(b.images.length > 0) - Number(a.images.length > 0),
    );
}

export async function getLessonPage(input: {
  learnerId: string;
  termId: string;
  householdId: string;
  objectiveCode: string;
}): Promise<LessonPage | null> {
  const courses = await getCourses(input.learnerId, input.termId);
  for (const { subject, course } of courses) {
    const index = course.lessons.findIndex((lesson) => lesson.objectiveCode === input.objectiveCode);
    if (index === -1) continue;
    const lesson = course.lessons[index]!;
    const unit = course.units.find((u) => u.lessons.some((l) => l.objectiveId === lesson.objectiveId)) ?? course.units[0]!;
    const previous = course.lessons[index - 1] ?? null;
    const next = course.lessons[index + 1] ?? null;

    const [meanings, passages, checkpoints, note, examQuestions, written] = await Promise.all([
      getCommandMeanings([subject.versionId]),
      getPassagesForObjective(lesson.objectiveId),
      getCheckpoints([lesson.objectiveId], new Map([[lesson.objectiveId, lesson.objectiveCode]])),
      getLessonNote(lesson.objectiveId),
      getExamQuestions(lesson.objectiveId),
      getWrittenPractice(lesson.objectiveId),
    ]);
    const visible = passages.filter((p) => p.status !== "hidden");
    const [read, practice] = await Promise.all([
      withImages(visible.filter((p) => p.kind === "read"), input.householdId),
      withImages(visible.filter((p) => p.kind === "practice"), input.householdId),
    ]);
    const videos = subject.resources.filter((r) => r.objectiveCode === lesson.objectiveCode && r.youtubeVideoId);
    const commandMeaning = meanings.get(lesson.commandWord.toLowerCase()) ?? null;

    const plan = lessonPlan({
      subjectName: subject.subjectName,
      objectiveText: lesson.text,
      topicName: lesson.topicName,
      commandWord: lesson.commandWord,
      commandMeaning,
      minutes: 40,
      mode: "learn",
      resource: null,
      checks: checkpoints.length,
      previousLesson: previous?.text ?? null,
    });

    const pick = (l: CourseLesson | null) => (l ? { objectiveCode: l.objectiveCode, text: l.text, number: l.number } : null);
    return {
      subject: { subjectCode: subject.subjectCode, subjectName: subject.subjectName, slug: subject.slug },
      unit: { number: unit.number, name: unit.name, code: unit.code },
      lesson,
      total: course.total,
      previous: pick(previous),
      next: pick(next),
      commandMeaning,
      plan,
      task: taskFor(lesson.commandWord),
      videos,
      read,
      practice,
      checkpoints,
      note,
      examQuestions,
      written,
    };
  }
  return null;
}
