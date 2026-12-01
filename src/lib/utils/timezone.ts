/** True for an IANA zone Intl accepts, such as "Africa/Dar_es_Salaam" ("Tanzania" is not one). */
export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The household's zone if valid, otherwise UTC, so a bad saved value never crashes a page. */
export function safeTimeZone(value: string | null | undefined): string {
  return value && isTimeZone(value) ? value : "UTC";
}
