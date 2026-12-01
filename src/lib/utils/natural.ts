/** Compares codes the way people read them: 1.2 before 1.10, 2 before 10. */
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function naturalCompare(left: string, right: string) {
  return collator.compare(left, right);
}
