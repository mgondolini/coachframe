import type { ErrorKey } from "@/i18n/keys";

/**
 * Risultato di ogni Server Action: successo con dati oppure errore. L'errore è un codice,
 * cioè la chiave del testo in messages (es. "validation.phoneRequired"): lo traduce il
 * componente che lo mostra.
 */
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: ErrorKey };

export function ok(): ActionResult<void>;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function fail(error: ErrorKey): { ok: false; error: ErrorKey } {
  return { ok: false, error };
}
