import { connection } from "next/server";
import { Suspense } from "react";

async function Marker() {
  await connection();
  return null;
}

/**
 * Il titolo delle pagine usa il nome dell'app salvato nel database (A-17) e si legge a ogni
 * richiesta. Questo segnaposto vuoto dice a Next.js che la parte dinamica è voluta: va messo
 * nelle pagine che, a parte il titolo, sono tutte statiche (il resto resta prerenderizzato).
 */
export function RequestTimeMarker() {
  return (
    <Suspense fallback={null}>
      <Marker />
    </Suspense>
  );
}
