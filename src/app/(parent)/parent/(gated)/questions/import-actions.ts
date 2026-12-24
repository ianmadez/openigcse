"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { questionsFromCsv } from "@/lib/assessment/csv";
import { toQuestionRow } from "@/lib/assessment/question";
import { requireGuardianSession } from "@/lib/auth/guardian-session";
import { createAssessment, setAssessmentItems } from "@/lib/data/assessment-builder";
import { getEnrolledCurriculum } from "@/lib/data/curriculum";
import { countNewQuestions, saveQuestions } from "@/lib/data/question-bank";

const inputSchema = z.object({
  text: z.string().min(1, "Paste or choose a CSV first.").max(2_000_000, "That file is too large; split it."),
  dryRun: z.boolean().default(false),
  quizTitle: z.string().trim().max(120).default(""),
});

export type ImportResult =
  | {
      ok: true;
      dryRun: boolean;
      count: number;
      skipped: number;
      errors: Array<{ line: number; message: string }>;
      subjects: string[];
      quizId: string | null;
      message: string;
    }
  | { ok: false; error: string; errors?: Array<{ line: number; message: string }> };

/**
 * Imports a CSV of questions into the bank (Step 3.x authoring, made bulk). `dryRun` checks every
 * row and reports what would import without writing, so the parent sees problems first. With a
 * quiz title, the imported questions also become one draft quiz per subject, ready to publish.
 */
export async function importQuestionsCsvAction(input: unknown): Promise<ImportResult> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const { householdId, profileId, learnerId, activeTermId } = guard.session;

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the file." };

  const subjects = activeTermId ? await getEnrolledCurriculum(learnerId, activeTermId) : [];
  const objectives = subjects.flatMap((subject) =>
    subject.objectives.map((objective) => ({
      id: objective.id,
      code: objective.code,
      subjectCode: subject.subjectCode,
      title: objective.text,
    })),
  );
  if (objectives.length === 0) return { ok: false, error: "No syllabus is enrolled this term, so there is nothing to tag questions to." };

  const read = questionsFromCsv(parsed.data.text, objectives);
  const rows = [];
  const errors = [...read.errors];
  for (const { line, input: question } of read.questions) {
    const built = toQuestionRow(question, householdId);
    if (built.ok) rows.push({ line, row: built.row });
    else errors.push({ line, message: built.error });
  }
  errors.sort((left, right) => left.line - right.line);

  const subjectOf = new Map(objectives.map((objective) => [objective.id, objective.subjectCode]));
  const subjectCodes = [...new Set(rows.map(({ row }) => subjectOf.get(row.objective_id) ?? ""))].filter(Boolean);

  if (parsed.data.dryRun || rows.length === 0) {
    const known = await countNewQuestions(rows.map(({ row }) => row));
    if (!known.ok) return { ok: false, error: known.error, errors };
    const copies = rows.length - known.fresh;
    return {
      ok: true,
      dryRun: true,
      count: rows.length,
      skipped: read.skipped,
      errors,
      subjects: subjectCodes,
      quizId: null,
      message:
        rows.length === 0
          ? "No question in the file is ready to import yet."
          : `${rows.length} ${rows.length === 1 ? "question is" : "questions are"} ready to import${copies ? `, but ${copies} ${copies === 1 ? "is" : "are"} already in the bank and will not be added twice` : ""}${errors.length ? `; ${errors.length} ${errors.length === 1 ? "row needs" : "rows need"} fixing first` : ""}.`,
    };
  }

  const saved = await saveQuestions(rows.map(({ row }) => ({ ...row, created_by: profileId })));
  if (!saved.ok) return { ok: false, error: saved.error, errors };

  let quizId: string | null = null;
  if (parsed.data.quizTitle && activeTermId) {
    for (const code of subjectCodes) {
      const subject = subjects.find((entry) => entry.subjectCode === code);
      if (!subject) continue;
      const items = rows
        .map(({ row }, index) => ({ row, id: saved.ids[index]! }))
        .filter(({ row }) => subjectOf.get(row.objective_id) === code)
        .slice(0, 60)
        .map(({ row, id }) => ({ questionId: id, marks: row.max_marks }))
        .filter((item, index, all) => all.findIndex((other) => other.questionId === item.questionId) === index);
      const marks = items.reduce((sum, item) => sum + item.marks, 0);
      const created = await createAssessment(activeTermId, learnerId, {
        title: subjectCodes.length > 1 ? `${parsed.data.quizTitle} (${subject.subjectName})` : parsed.data.quizTitle,
        category: "WeeklyQuiz",
        routeId: subject.routeId,
        scheduledDate: null,
        durationMinutes: Math.min(300, Math.max(10, Math.round(marks * 1.5))),
        thresholds: [],
        paperCode: null,
        examSeries: null,
        paperVariant: null,
        paperUrl: null,
      });
      if (!created.ok) return { ok: false, error: `Questions saved, but the quiz was not: ${created.error}`, errors };
      const placed = await setAssessmentItems(created.id, items);
      if (!placed.ok) return { ok: false, error: `Questions saved, but the quiz was not filled: ${placed.error}`, errors };
      quizId ??= created.id;
    }
  }

  revalidatePath("/parent/questions");
  revalidatePath("/parent/assessments");
  return {
    ok: true,
    dryRun: false,
    count: rows.length,
    skipped: read.skipped,
    errors,
    subjects: subjectCodes,
    quizId,
    message: `Added ${saved.added} ${saved.added === 1 ? "question" : "questions"} to the bank${quizId ? " and made a draft quiz" : ""}.${
      saved.added < rows.length ? ` ${rows.length - saved.added} already there, so not added twice.` : ""
    }${
      errors.length ? ` ${errors.length} ${errors.length === 1 ? "row was" : "rows were"} left out.` : ""
    }`,
  };
}
