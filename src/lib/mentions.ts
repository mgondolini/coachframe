/**
 * Menzioni (B-05): nel testo restano come "@Nome Cognome"; chi è menzionato si salva a parte
 * con il suo id. Qui si cercano nel testo per evidenziarle e per tenere solo quelle rimaste.
 */

export type Mention = { id: string; name: string };

export type BodySegment = { text: string } | { text: string; mention: Mention };

/** Le menzioni scelte che sono ancora nel testo, una volta sola ciascuna. */
export function keepMentions(body: string, mentions: Mention[]): Mention[] {
  const seen = new Set<string>();
  return mentions.filter((mention) => {
    if (seen.has(mention.id) || !mention.name || !hasMention(body, mention.name)) return false;
    seen.add(mention.id);
    return true;
  });
}

function isBoundary(char: string | undefined): boolean {
  return char === undefined || !/[\p{L}\p{N}_]/u.test(char);
}

function hasMention(body: string, name: string): boolean {
  return findMention(body, `@${name}`, 0) !== -1;
}

/** Posizione di "@Nome" dal punto indicato, solo se non continua con altre lettere. */
function findMention(body: string, token: string, from: number): number {
  let index = body.indexOf(token, from);
  while (index !== -1) {
    if (isBoundary(body[index + token.length]) && isBoundary(body[index - 1])) return index;
    index = body.indexOf(token, index + 1);
  }
  return -1;
}

/**
 * Il testo diviso in parti, con le menzioni a parte per evidenziarle. Solo le persone
 * davvero menzionate: un "@" scritto a mano resta testo.
 */
export function splitMentions(body: string, mentions: Mention[]): BodySegment[] {
  // I nomi più lunghi prima: "@Anna Maria" non diventa "@Anna" seguito da " Maria".
  const tokens = mentions
    .filter((mention) => mention.name)
    .map((mention) => ({ mention, token: `@${mention.name}` }))
    .sort((a, b) => b.token.length - a.token.length);
  const segments: BodySegment[] = [];
  let position = 0;
  let text = "";

  while (position < body.length) {
    const match =
      body[position] === "@" && isBoundary(body[position - 1])
        ? tokens.find(
            ({ token }) =>
              body.startsWith(token, position) && isBoundary(body[position + token.length]),
          )
        : undefined;
    if (match) {
      if (text) segments.push({ text });
      text = "";
      segments.push({ text: match.token, mention: match.mention });
      position += match.token.length;
    } else {
      text += body[position];
      position += 1;
    }
  }
  if (text) segments.push({ text });
  return segments;
}

/**
 * Menzione che si sta scrivendo: la "@" prima del cursore e le lettere dopo (al massimo due
 * parole, per "Nome Cognome"). null se il cursore non è dentro una menzione.
 */
export function mentionQuery(body: string, caret: number): { start: number; query: string } | null {
  const before = body.slice(0, caret);
  const match = /(^|[\s(])@([\p{L}\p{N}'_-]*(?: [\p{L}\p{N}'_-]*)?)$/u.exec(before);
  if (!match) return null;
  const query = match[2] ?? "";
  if (query.length > 40 || query.endsWith("  ")) return null;
  return { start: before.length - query.length - 1, query };
}

/** Sostituisce la menzione in scrittura con "@Nome Cognome " e dice dove va il cursore. */
export function insertMention(
  body: string,
  start: number,
  caret: number,
  name: string,
): { body: string; caret: number } {
  const token = `@${name} `;
  const rest = body.slice(caret).replace(/^ /, "");
  return { body: body.slice(0, start) + token + rest, caret: start + token.length };
}
