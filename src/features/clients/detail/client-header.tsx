import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import { enumKey } from "@/i18n/keys";
import type { ClientAccountStatus, ClientPhase } from "@/lib/constants";
import { cn } from "@/lib/utils";

import { ClientStatusBadge } from "../client-status-badge";

type ClientHeaderProps = {
  client: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    status: ClientAccountStatus;
    phase: ClientPhase | null;
    activatedAt: string | null;
  };
  tab: "detail" | "modules";
};

/** Percorso, nome, stati e tab della scheda cliente (A-03). */
export function ClientHeader({ client, tab }: ClientHeaderProps) {
  const t = useTranslations("clients");
  const format = useFormatter();
  const tabs = [
    { id: "detail", href: `/admin/clienti/${client.id}`, label: t("detail.tabDetail") },
    { id: "modules", href: `/admin/clienti/${client.id}/moduli`, label: t("detail.tabModules") },
  ] as const;

  return (
    <>
      <nav aria-label={t("detail.breadcrumb")} className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link
              href="/admin/clienti"
              className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("list.title")}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            {client.fullName}
          </li>
        </ol>
      </nav>

      <header className="flex flex-wrap items-center gap-4">
        <UserAvatar
          name={client.fullName}
          imageUrl={client.avatarUrl}
          className="size-16 text-xl"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {client.fullName}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <ClientStatusBadge status={client.status} />
            {client.phase ? (
              <Badge variant="success">{t(`phase.${enumKey(client.phase)}`)}</Badge>
            ) : null}
            {client.activatedAt ? (
              <span>
                {t("detail.activeSince", {
                  date: format.dateTime(new Date(client.activatedAt), "day"),
                })}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <nav aria-label={t("detail.tabs")} className="border-b">
        <ul className="flex gap-2">
          {tabs.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                aria-current={item.id === tab ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 px-3 font-medium",
                  item.id === tab
                    ? "border-brand text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
