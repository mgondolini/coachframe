import { connection, NextResponse } from "next/server";

/**
 * Stato del server. Risponde se Next è vivo e dice quale commit è in produzione.
 * La usano l'HEALTHCHECK del container e chi vuole controllare un deploy.
 */
export async function GET() {
  await connection();
  return NextResponse.json(
    { ok: true, version: process.env.APP_COMMIT },
    { headers: { "Cache-Control": "no-store" } },
  );
}
