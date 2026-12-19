import { useTranslations } from "next-intl";

import { ERROR_VALUES } from "./error-values";
import type { ErrorKey } from "./keys";

/**
 * Traduce i codici d'errore di schemi e Server Actions. Un codice sconosciuto (non dovrebbe
 * succedere: le chiavi sono tipizzate) diventa l'errore generico.
 */
export function useErrorText() {
  const t = useTranslations();
  const translate = t as unknown as (key: string, values: typeof ERROR_VALUES) => string;
  return (code: string | undefined | null): string | undefined => {
    if (!code) return undefined;
    return translate(t.has(code as ErrorKey) ? code : "common.errors.generic", ERROR_VALUES);
  };
}
