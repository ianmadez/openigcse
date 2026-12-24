/**
 * Which question to ask today when a lesson has several: a different one each day, the same one all
 * day, so coming back to a lesson never means remembering last time's answer.
 */
export function questionsOfTheDay<T extends { objectiveCode: string }>(questions: T[], dayIso: string): Map<string, T> {
  const byObjective = new Map<string, T[]>();
  for (const question of questions) byObjective.set(question.objectiveCode, [...(byObjective.get(question.objectiveCode) ?? []), question]);
  const day = Math.floor(Date.parse(`${dayIso}T00:00:00Z`) / 86_400_000);
  return new Map([...byObjective].map(([code, list]) => [code, list[day % list.length]!]));
}
