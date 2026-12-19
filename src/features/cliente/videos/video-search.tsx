import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** "Cerca un video" (V-08): un normale modulo GET, l'indirizzo diventa /app/video?q=… */
export function VideoSearch({ query }: { query: string }) {
  const t = useTranslations("videos.client.search");
  return (
    <form role="search" action="/app/video" className="flex gap-2">
      <label htmlFor="cerca-video" className="sr-only">
        {t("label")}
      </label>
      <Input
        id="cerca-video"
        type="search"
        name="q"
        defaultValue={query}
        placeholder={t("placeholder")}
        maxLength={100}
        className="min-h-11 flex-1"
      />
      <Button type="submit" className="min-h-11">
        <Search aria-hidden data-icon="inline-start" />
        {t("submit")}
      </Button>
    </form>
  );
}
