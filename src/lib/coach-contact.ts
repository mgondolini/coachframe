/** Chat coach aperta del cliente: il coach e i temi di cui è di riferimento. */
export type CoachChatRef = { coachId: string; topicIds: string[] };

export type CoachChatChoice = { kind: "coach"; coachId: string } | { kind: "choose" } | null;

/**
 * A chi scrivere per sbloccare un modulo (V-03): il coach di riferimento del tema del modulo.
 * Senza tema, o se il tema non ha un coach, l'unico coach di riferimento; se sono più di uno
 * si sceglie. null se il cliente non ha chat coach aperte.
 */
export function pickCoachChat(chats: CoachChatRef[], topicId: string | null): CoachChatChoice {
  const byTopic = topicId ? chats.find((chat) => chat.topicIds.includes(topicId)) : undefined;
  if (byTopic) return { kind: "coach", coachId: byTopic.coachId };
  const coaches = [...new Set(chats.map((chat) => chat.coachId))];
  if (coaches.length === 1 && coaches[0]) return { kind: "coach", coachId: coaches[0] };
  return coaches.length > 1 ? { kind: "choose" } : null;
}
