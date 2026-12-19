import type { Messages } from "next-intl";

/** Tutte le chiavi di messages/it.json in forma completa, es. "validation.phoneRequired". */
type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;

/** Codici d'errore restituiti da schemi Zod e Server Actions: sempre chiavi, mai frasi. */
export type ErrorKey = Extract<
  MessageKey,
  `validation.${string}` | `${string}.errors.${string}` | `common.errors.${string}`
>;

/** Un codice d'errore controllato dal typecheck: errorKey("validation.phoneRequired"). */
export function errorKey<K extends ErrorKey>(key: K): K {
  return key;
}

/** "in_progress" → "inProgress", anche come tipo. */
export type CamelCase<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<CamelCase<Tail>>}`
  : S;

/**
 * Chiave dei testi per un valore di dominio in snake_case (enum del database): le chiavi
 * sono in camelCase. Es. t(`phase.${enumKey(phase)}`).
 */
export function enumKey<S extends string>(value: S): CamelCase<S> {
  return value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()) as CamelCase<S>;
}
