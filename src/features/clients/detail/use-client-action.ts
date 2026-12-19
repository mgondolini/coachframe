"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { useErrorText } from "@/i18n/use-error-text";
import type { ActionResult } from "@/lib/action-result";

type RunOptions = {
  onDone?: () => void;
  /** Mostra l'errore, già tradotto, dove serve (es. dentro un modulo); senza, compare come avviso. */
  onError?: (message: string) => void;
};

/**
 * Esegue una Server Action della scheda: messaggio di conferma o di errore. La pagina si
 * aggiorna da sola, perché l'azione invalida il percorso.
 */
export function useClientAction() {
  const [pending, startTransition] = useTransition();
  const errorText = useErrorText();

  /** success: testo già tradotto del messaggio di conferma. */
  function run(
    action: () => Promise<ActionResult<unknown>>,
    success: string,
    options: RunOptions = {},
  ) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(success);
        options.onDone?.();
        return;
      }
      const message = errorText(result.error) ?? "";
      if (options.onError) options.onError(message);
      else toast.error(message);
    });
  }

  return { pending, run };
}
