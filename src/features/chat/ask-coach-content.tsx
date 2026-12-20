import { UserX } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { UserAvatar } from "@/components/user-avatar";
import { requireUser } from "@/server/services/auth.service";
import { listOpenCoachChats, type OpenCoachChat } from "@/server/services/chat.service";
import { askCoachSchema } from "@/server/validation/chat.schema";

type AskCoachContentProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * "Chiedi come sbloccarlo" (V-03): apre la chat con il coach indicato, o con l'unico coach di
 * riferimento, con il messaggio già scritto. Se i coach sono più di uno si sceglie a chi scrivere.
 */
export async function AskCoachContent({ searchParams }: AskCoachContentProps) {
  const user = await requireUser(["client"]);
  const raw = await searchParams;
  const parsed = askCoachSchema.safeParse({
    coach: typeof raw.coach === "string" ? raw.coach : undefined,
    modulo: typeof raw.modulo === "string" ? raw.modulo : undefined,
  });
  const { coach, modulo } = parsed.success ? parsed.data : {};
  const [chats, t] = await Promise.all([listOpenCoachChats(user), getTranslations("chat.ask")]);

  function href(chat: OpenCoachChat) {
    if (!modulo) return `/app/chat/${chat.id}`;
    const draft = t("draft", { coach: chat.firstName, module: modulo });
    return `/app/chat/${chat.id}?${new URLSearchParams({ bozza: draft }).toString()}`;
  }

  const chosen = coach ? chats.find((chat) => chat.coachId === coach) : undefined;
  const only = chats.length === 1 ? chats[0] : undefined;
  const target = chosen ?? only;
  if (target) redirect(href(target));

  if (chats.length === 0) {
    return (
      <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-brand">
          <UserX aria-hidden className="size-7" />
        </span>
        <h2 className="text-lg font-semibold">{t("emptyTitle")}</h2>
        <p className="text-base text-muted-foreground">{t("emptyDescription")}</p>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="chiedi-sblocco"
      className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="chiedi-sblocco" className="text-lg font-semibold">
          {t("title")}
        </h2>
        <p className="text-base text-muted-foreground">{t("description")}</p>
      </div>
      <ul className="overflow-hidden rounded-[20px] border bg-card">
        {chats.map((chat) => (
          <li key={chat.id} className="border-b last:border-b-0">
            <Link
              href={href(chat)}
              className="flex min-h-16 items-center gap-3 px-4 py-2 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <UserAvatar name={chat.name ?? ""} imageUrl={chat.avatarUrl} className="size-11" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">
                  {t("write", { name: chat.name ?? "" })}
                </span>
                <span className="truncate text-sm text-muted-foreground">
                  {chat.topics.join(", ")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
