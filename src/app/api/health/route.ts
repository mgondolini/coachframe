import { connection, NextResponse } from "next/server";

/** Usata dall'HEALTHCHECK del container: risponde se il server Next è vivo. */
export async function GET() {
  await connection();
  return NextResponse.json(
    { status: "ok", time: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
