"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/error-state";

/** Mostrato quando una pagina di quest'area va in errore. "Riprova" ricarica solo la pagina. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorState onRetry={retry} />;
}
