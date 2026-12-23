/**
 * Whether the person looking at an error can do anything about it. "Pick a date" they can; a
 * database refusal or an unreadable row they cannot, and the only useful thing to offer is a report.
 * A message is reportable unless it says what to do, so a new, unexpected one always offers it.
 */
const TECHNICAL =
  /violates|duplicate key|row-level|schema cache|PGRST|JWT|null value|syntax error|permission denied|does not exist|statement timeout|fetch failed|unexpected (?:token|end|response)|undefined|not a function|invalid (?:input|uuid|type)|^expected |not configured|JSON body|^Line \d+:|could not be read\b|is not an? [\w ]*\bid\b/i;

const ACTIONABLE =
  /\b(?:pick|choose|enter|type|tick|untick|tag|give|add|fill in|write|attach|paste|confirm|unlock|pair|reload|reopen|import|record|allow|turn on|sign in|sign up|check|make it|keep the|save the|save before|ask (?:the|a|your) parent|try again|send it when|remove (?:it|one|the)|finish onboarding|use (?:a|an|the|24)|set both|wait)\b|too many attempts|could not be reached|offline|already|does not match|not the (?:current|guardian) PIN|has passed|up to \d|at (?:least|most)|too long|twice|share (?:a|the)|has to come after|must (?:be|have|belong)|needs? (?:a|an|at|its)\b|run from|only the learner's own|can only be|has been sat|is empty|cannot be embedded|no public video|does not look like|waiting for/i;

export function needsReport(message: string) {
  if (TECHNICAL.test(message)) return true;
  return !ACTIONABLE.test(message);
}

const KEY = "openigcse:reported-error";

export type ReportedError = { message: string; page: string; context?: string };

/** Hands the error to the report page, which may open in another tab. */
export function keepError(error: ReportedError) {
  try {
    localStorage.setItem(KEY, JSON.stringify(error));
  } catch {
    /* the message is on the clipboard as well */
  }
}

export function readKeptError(): ReportedError | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as ReportedError | null;
    return typeof kept?.message === "string" ? kept : null;
  } catch {
    return null;
  }
}

export function forgetError() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

/** The report, already written, so it can be sent with one press. */
export function reportFrom(error: ReportedError, max = 4000) {
  const context = error.context?.trim();
  return {
    summary: `Error: ${error.message}`.replace(/\s+/g, " ").slice(0, 140),
    details: `This message came up on ${error.page}:\n${error.message}${context ? `\n\nWhat was being used:\n${context}` : ""}`.slice(0, max),
  };
}
