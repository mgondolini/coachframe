import { type NextRequest, NextResponse } from "next/server";

import {
  exchangeEmailCode,
  isEmailLinkType,
  verifyEmailLink,
} from "@/server/services/auth.service";

/** Pagine a cui un link email può portare dopo la verifica. */
const ALLOWED_NEXT = ["/reimposta-password", "/app/profilo?email=confermata"];
const DEFAULT_NEXT = "/reimposta-password";

/**
 * Link delle email di Supabase: verifica il token, apre la sessione e prosegue.
 * - token_hash e type: modello in supabase/templates (funziona da qualsiasi dispositivo);
 * - code: modello predefinito di Supabase (solo nello stesso browser della richiesta).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? DEFAULT_NEXT;
  const next = ALLOWED_NEXT.includes(nextParam) ? nextParam : DEFAULT_NEXT;

  let verified = false;
  if (tokenHash && isEmailLinkType(type)) verified = await verifyEmailLink(tokenHash, type);
  else if (code) verified = await exchangeEmailCode(code);

  return NextResponse.redirect(
    new URL(verified ? next : "/login?errore=link-non-valido", request.url),
  );
}
