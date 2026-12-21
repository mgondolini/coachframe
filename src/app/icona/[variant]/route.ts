import { notFound } from "next/navigation";

import { isPwaIconVariant } from "@/lib/pwa";
import { renderPwaIcon } from "@/server/services/settings.service";

/** L'indirizzo contiene la versione (?v=): cambia con il logo, quindi la cache può durare. */
const CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";

/** Icone dell'app installabile (NF-02): /icona/192, /icona/512, /icona/maskable, /icona/apple. */
export async function GET(_request: Request, { params }: RouteContext<"/icona/[variant]">) {
  const { variant } = await params;
  if (!isPwaIconVariant(variant)) notFound();
  const icon = await renderPwaIcon(variant);
  if (icon instanceof Response) {
    const headers = new Headers(icon.headers);
    headers.set("Cache-Control", CACHE_CONTROL);
    return new Response(icon.body, { status: icon.status, headers });
  }
  return new Response(new Blob([icon], { type: "image/png" }), {
    headers: { "Content-Type": "image/png", "Cache-Control": CACHE_CONTROL },
  });
}
