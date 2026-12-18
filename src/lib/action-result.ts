/**
 * Risultato di ogni Server Action: successo con dati oppure errore leggibile.
 * L'errore è un messaggio in italiano da mostrare all'utente.
 */
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };

export function ok(): ActionResult<void>;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}
