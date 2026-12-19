import { format } from "date-fns";
import { it } from "date-fns/locale";

import { UserAvatar } from "@/components/user-avatar";
import { formatPhone } from "@/lib/phone";
import type { ClientListItem } from "@/server/services/clients.service";

import { ClientStatusBadge } from "./client-status-badge";
import { SendInviteButton } from "./send-invite-button";

function formatDate(value: string | null): string {
  return value ? format(new Date(value), "d MMM yyyy", { locale: it }) : "—";
}

/** Elenco clienti (A-01, prima versione): persona, cellulare, coach, stato e invito. */
export function ClientsTable({ clients }: { clients: ClientListItem[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[760px] text-left text-base">
        <caption className="sr-only">Clienti</caption>
        <thead className="border-b bg-muted text-sm text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Persona
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Cellulare
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Coach di riferimento
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Stato
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Ultimo invito
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              <span className="sr-only">Azioni</span>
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
              <td className="px-4 py-3 whitespace-nowrap">{formatPhone(client.phone)}</td>
              <td className="px-4 py-3">{client.coachName}</td>
              <td className="px-4 py-3">
                <ClientStatusBadge status={client.status} />
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                {formatDate(client.lastInviteSentAt)}
              </td>
              <td className="px-4 py-3 text-right">
                {client.canInvite ? (
                  <SendInviteButton
                    clientId={client.id}
                    clientName={client.fullName}
                    resend={client.status !== "to_invite"}
                    size="sm"
                  />
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
