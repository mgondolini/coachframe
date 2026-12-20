/**
 * Coach da contattare per sbloccare un modulo (V-03): il coach di riferimento del tema del
 * modulo, se ha un cellulare; altrimenti il primo coach di riferimento che ce l'ha.
 */
export function pickCoachContact<T extends { topicId: string; phone: string | null }>(
  coaches: T[],
  topicId: string | null,
): (T & { phone: string }) | null {
  const hasPhone = (coach: T): coach is T & { phone: string } => !!coach.phone;
  const byTopic = topicId ? coaches.find((coach) => coach.topicId === topicId) : undefined;
  if (byTopic && hasPhone(byTopic)) return byTopic;
  return coaches.find(hasPhone) ?? null;
}
