import { MessagesSquare } from "lucide-react";
import { useTranslations } from "next-intl";

/** Pagina /chat su desktop, a destra dell'elenco: nessuna chat aperta. */
export function ChatIndex() {
  const t = useTranslations("chat.index");
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-brand">
        <MessagesSquare aria-hidden className="size-7" />
      </span>
      <h2 className="text-lg font-semibold">{t("title")}</h2>
      <p className="text-base text-muted-foreground">{t("description")}</p>
    </div>
  );
}
