"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import type { ActionResult } from "@/lib/action-result";

type RunOptions = {
  onDone?: () => void;
  /** Mostra l'errore dove serve (es. dentro un modulo); senza, compare come avviso. */
  onError?: (message: string) => void;
};

/**
 * Esegue una Server Action della scheda: messaggio di conferma o di errore. La pagina si
 * aggiorna da sola, perché l'azione invalida il percorso.
 */
export function useClientAction() {
  const [pending, startTransition] = useTransition();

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
      } else if (options.onError) {
        options.onError(result.error);
      } else {
        toast.error(result.error);
      }
    });
  }

  return { pending, run };
}
