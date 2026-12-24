/** Right answers, on different days, that clear a mistake. The rule itself lives in resolve_mistake(). */
export const STEPS = 3;

/** The days between now and the day a mistake comes back, in words. */
export function comesBack(dueOn: string | null, today: string): string {
  if (!dueOn) return "today";
  const days = Math.round((Date.parse(dueOn) - Date.parse(today)) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  const date = new Date(`${dueOn}T00:00:00Z`);
  const format: Intl.DateTimeFormatOptions = days < 7 ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" };
  return `on ${new Intl.DateTimeFormat("en-GB", { ...format, timeZone: "UTC" }).format(date)}`;
}

/** What to say after an answer to a mistake's question. */
export function redoMessage(
  result: { correct: boolean; resolved: boolean; streak: number; nextDueOn: string | null },
  today: string,
): string {
  if (result.resolved) return `Correct. That is ${STEPS} out of ${STEPS}: this one is fixed.`;
  const back = comesBack(result.nextDueOn, today);
  return result.correct
    ? `Correct. ${result.streak} of ${STEPS} done. A new question on this comes back ${back}.`
    : `Not this time. A different question on this comes back ${back}.`;
}

const REFERS_TO_ORDER = /\b(above|below|both|neither|none of|all of|options?)\b|\b[A-D] and [A-D]\b|^[A-D]$/i;

/**
 * A question he has met before is asked with its answers in another order, so the place of the
 * right one is no help. Answers that point at each other keep their order.
 */
export function reorder<T extends { text: string }>(options: T[], seed: string): T[] {
  if (options.some((option) => REFERS_TO_ORDER.test(option.text.trim()))) return options;
  let state = 7;
  for (const char of seed) state = (state * 31 + char.charCodeAt(0)) >>> 0;
  const result = [...options];
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    const other = (state >>> 16) % (index + 1);
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  return result;
}

export function checkpointMessage(result: { correct: boolean; correctOption: string | null }) {
  if (result.correct) return "Correct.";
  return result.correctOption ? `Not quite. The answer is ${result.correctOption}.` : "Not quite.";
}

/**
 * The event a checkpoint writes (Step 4.2). A practice task earns Application_Question; a lesson
 * or a review earns Active_Recall.
 */
export function checkpointKind(action: "review" | "learn" | "practice"): "recall" | "practice" {
  return action === "practice" ? "practice" : "recall";
}
