/**
 * Bacheca (B-02, B-03): indirizzo dei filtri per tema e cursore della paginazione.
 */

/** Nome del tema nell'indirizzo: "Personal branding" → "personal-branding" (?tema=…). */
export function topicSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Tema del filtro ?tema=: il primo con quello slug, nell'ordine dato. */
export function findTopicBySlug<T extends { name: string }>(
  topics: T[],
  slug: string | undefined,
): T | undefined {
  if (!slug) return undefined;
  return topics.find((topic) => topicSlug(topic.name) === slug);
}

/** Cursore della paginazione: data e id dell'ultimo post caricato. */
export type FeedCursor = { createdAt: string; id: string };

export function nextCursor<T extends { createdAt: string; id: string }>(
  page: T[],
  pageSize: number,
): FeedCursor | null {
  const last = page.at(-1);
  return page.length >= pageSize && last ? { createdAt: last.createdAt, id: last.id } : null;
}
