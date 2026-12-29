import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { TopicBadge } from "@/components/topic-badge";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import type { Topic } from "@/server/services/coaches.service";
import type { TeamInvite, TeamMember } from "@/server/services/team.service";

import { CoachTopicsDialog } from "./coach-topics-dialog";
import { StaffInviteActions } from "./staff-invite-actions";
import { StaffStatusAction } from "./staff-status-action";

const CELL = "px-4 py-3";

/**
 * Elenco del team (A-13): persona, ruolo, clienti di cui è coach di riferimento, temi
 * seguiti, stato dell'account e azioni. In fondo gli inviti ancora aperti.
 */
export function TeamTable({
  members,
  invites,
  topics,
}: {
  members: TeamMember[];
  invites: TeamInvite[];
  topics: Topic[];
}) {
  const t = useTranslations("team.table");
  const tRoles = useTranslations("team.invite.roleOptions");
  const format = useFormatter();

  return (
    <div className="relative overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[1000px] text-left text-base">
        <caption className="sr-only">{t("caption")}</caption>
        <thead className="border-b bg-muted text-sm text-muted-foreground">
          <tr>
            <th scope="col" className={`${CELL} font-medium`}>
              {t("person")}
            </th>
            <th scope="col" className={`${CELL} font-medium`}>
              {t("role")}
            </th>
            <th scope="col" className={`${CELL} font-medium`}>
              {t("clients")}
            </th>
            <th scope="col" className={`${CELL} font-medium`}>
              {t("topics")}
            </th>
            <th scope="col" className={`${CELL} font-medium`}>
              {t("status")}
            </th>
            <th scope="col" className={`${CELL} text-right font-medium`}>
              {t("actions")}
            </th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.id} className="border-b last:border-b-0">
              <td className={CELL}>
                <div className="flex items-center gap-3">
                  <UserAvatar
                    name={member.fullName}
                    imageUrl={member.avatarUrl}
                    fallback={member.email}
                  />
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium text-foreground">
                      {member.isSelf ? t("self", { name: member.fullName }) : member.fullName}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">{member.email}</span>
                  </div>
                </div>
              </td>
              <td className={CELL}>{tRoles(member.role)}</td>
              <td className={CELL}>
                {member.clientsCount > 0 ? (
                  <Link
                    href={`/admin/clienti?coach=${member.id}`}
                    className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4"
                  >
                    {t("clientsCount", { count: member.clientsCount })}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">{t("noClients")}</span>
                )}
              </td>
              <td className={CELL}>
                <div className="flex flex-col items-start gap-2">
                  {member.topics.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5" aria-label={t("topics")}>
                      {member.topics.map((topic) => (
                        <li key={topic.id}>
                          <TopicBadge name={topic.name} color={topic.color} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-muted-foreground">{t("noTopics")}</span>
                  )}
                  {member.status === "active" ? (
                    <CoachTopicsDialog
                      coachId={member.id}
                      name={member.fullName}
                      topics={topics}
                      selected={member.topics.map((topic) => topic.id)}
                    />
                  ) : null}
                </div>
              </td>
              <td className={CELL}>
                {member.status === "disabled" ? (
                  <Badge variant="destructive">{t("statusDisabled")}</Badge>
                ) : (
                  <Badge variant="success">{t("statusActive")}</Badge>
                )}
              </td>
              <td className={`${CELL} text-right`}>
                {member.isSelf ? null : (
                  <StaffStatusAction
                    userId={member.id}
                    name={member.fullName}
                    status={member.status}
                    referenceClients={member.referenceClients}
                    canDelete={member.role === "coach"}
                  />
                )}
              </td>
            </tr>
          ))}
          {invites.map((invite) => (
            <tr key={invite.id} className="border-b last:border-b-0">
              <td className={CELL}>
                <div className="flex items-center gap-3">
                  <UserAvatar name={invite.fullName} />
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium text-foreground">{invite.fullName}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {t("invitedOn", {
                        date: format.dateTime(new Date(invite.sentAt), "dayMonth"),
                      })}
                    </span>
                  </div>
                </div>
              </td>
              <td className={CELL}>{tRoles(invite.role)}</td>
              <td className={CELL}>
                <span className="text-muted-foreground">{t("noClients")}</span>
              </td>
              <td className={CELL}>
                <span className="text-muted-foreground">{t("noTopics")}</span>
              </td>
              <td className={CELL}>
                {invite.expired ? (
                  <Badge variant="sand">{t("statusExpired")}</Badge>
                ) : (
                  <Badge variant="secondary">{t("statusInvited")}</Badge>
                )}
              </td>
              <td className={CELL}>
                <StaffInviteActions inviteId={invite.id} name={invite.fullName} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
