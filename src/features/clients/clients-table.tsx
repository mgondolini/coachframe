import Link from "next/link";

import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import type { ClientListItem } from "@/server/services/clients.service";

import { ClientJourneyBadge } from "./client-journey-badge";
import { ClientStatusBadge } from "./client-status-badge";
import { SendInviteButton } from "./send-invite-button";
import { useFormatter, useTranslations } from "next-intl";
import { isSameRomeDay } from "@/lib/dates";

/**
 * Elenco clienti (A-01): persona, registrazione e attivazione, coach di riferimento, stato
 * del percorso, moduli sbloccati e video visti nei moduli sbloccati (A-06).
 */
export function ClientsTable({ clients }: { clients: ClientListItem[] }) {
  const t = useTranslations("clients.table");
  const tc = useTranslations("common");
  const format = useFormatter();

  function activationNote(client: ClientListItem): string {
    if (!client.activatedAt) return t("notActivated");
    if (isSameRomeDay(client.activatedAt, client.createdAt)) return t("activatedSameDay");
    return t("activatedOn", { date: format.dateTime(new Date(client.activatedAt), "dayMonth") });
  }

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[1000px] text-left text-base">
        <caption className="sr-only">{t("caption")}</caption>
        <thead className="border-b bg-muted text-sm text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("person")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("registration")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("coach")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("journey")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("modules")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("seenVideos")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              <span className="sr-only">{t("actions")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {clients.map((client) => (
            <tr key={client.id} className="border-b last:border-b-0">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <UserAvatar name={client.fullName} imageUrl={client.avatarUrl} />
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium text-foreground">{client.fullName}</span>
                    {client.email ? (
                      <span className="truncate text-sm text-muted-foreground">{client.email}</span>
                    ) : null}
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <div className="flex flex-col">
                  <span>{format.dateTime(new Date(client.createdAt), "shortDay")}</span>
                  <span className="text-sm text-muted-foreground">{activationNote(client)}</span>
                </div>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <UserAvatar
                    name={client.coachName}
                    imageUrl={client.coachAvatarUrl}
                    className="size-8"
                  />
                  <span>{client.coachName || tc("unnamed")}</span>
                </div>
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ClientJourneyBadge journey={client.journey} />
                  {client.journey === "awaiting" || client.status === "disabled" ? (
                    <ClientStatusBadge status={client.status} />
                  ) : null}
                </div>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {client.progress.totalModules > 0
                  ? t("modulesCount", {
                      open: client.progress.openModules,
                      total: client.progress.totalModules,
                    })
                  : "—"}
              </td>
              <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                {client.progress.seenPercent === null
                  ? "—"
                  : format.number(client.progress.seenPercent / 100, { style: "percent" })}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-2">
                  {client.awaitingActivation ? (
                    <SendInviteButton
                      clientId={client.id}
                      clientName={client.fullName}
                      resend={client.status !== "to_invite"}
                      size="sm"
                    />
                  ) : null}
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/admin/clienti/${client.id}`}>
                      {t.rich("open", {
                        name: client.fullName,
                        sr: (chunks) => <span className="sr-only">{chunks}</span>,
                      })}
                    </Link>
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
