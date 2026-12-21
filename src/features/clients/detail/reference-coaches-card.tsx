"use client";

import { Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { TopicBadge } from "@/components/topic-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useServerAction } from "@/components/use-server-action";
import { UserAvatar } from "@/components/user-avatar";
import { removeClientCoachAction, setClientCoachAction } from "@/server/actions/clients.actions";
import type { ClientCoachView, StaffOption } from "@/server/services/clients.service";
import type { Topic } from "@/server/services/coaches.service";

import { DetailCard } from "./detail-card";

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

type ReferenceCoachesCardProps = {
  clientId: string;
  coaches: ClientCoachView[];
  /** Solo l'admin cambia, toglie o aggiunge i coach di riferimento (ST-05). */
  canChange: boolean;
  /** Staff attivo, tra cui scegliere. */
  options: StaffOption[];
  /** Temi attivi, nell'ordine scelto. */
  topics: Topic[];
  /** Per ogni tema, chi lo segue: il primo è la proposta di "Aggiungi tema". */
  topicCoaches: Record<string, string[]>;
};

/** "Coach di riferimento" (A-05): una riga per tema, con le azioni dell'admin. */
export function ReferenceCoachesCard({
  clientId,
  coaches,
  canChange,
  options,
  topics,
  topicCoaches,
}: ReferenceCoachesCardProps) {
  const t = useTranslations("clients.referenceCoaches");
  const uncovered = topics.filter((topic) => !coaches.some((coach) => coach.topicId === topic.id));
  const [adding, setAdding] = useState(false);

  return (
    <DetailCard title={t("title")}>
      {coaches.length === 0 ? (
        <p className="text-base text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {coaches.map((coach) => (
            <CoachRow
              key={coach.topicId}
              clientId={clientId}
              coach={coach}
              canChange={canChange}
              options={options}
            />
          ))}
        </ul>
      )}

      {canChange && uncovered.length > 0 ? (
        adding ? (
          <AddTopicForm
            clientId={clientId}
            topics={uncovered}
            options={options}
            topicCoaches={topicCoaches}
            onClose={() => setAdding(false)}
          />
        ) : (
          <Button type="button" variant="outline" className="w-fit" onClick={() => setAdding(true)}>
            <Plus aria-hidden data-icon="inline-start" />
            {coaches.length === 0 ? t("assign") : t("addTopic")}
          </Button>
        )
      ) : null}

      <p className="text-sm text-muted-foreground">
        {canChange ? t("sharedAdmin") : t("sharedCoach")}
      </p>
    </DetailCard>
  );
}

function CoachRow({
  clientId,
  coach,
  canChange,
  options,
}: {
  clientId: string;
  coach: ClientCoachView;
  canChange: boolean;
  options: StaffOption[];
}) {
  const t = useTranslations("clients.referenceCoaches");
  const tc = useTranslations("common");
  const format = useFormatter();
  const selectId = useId();
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState(coach.coachId);
  const save = useServerAction();
  const remove = useServerAction();
  const name = coach.coachName || tc("unnamed");

  return (
    <li className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-3">
        <TopicBadge name={coach.topicName} color={coach.topicColor} />
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <UserAvatar name={coach.coachName} imageUrl={coach.avatarUrl} className="size-10" />
          <span className="flex min-w-0 flex-col">
            <span className="font-medium text-foreground">{name}</span>
            <span className="text-sm text-muted-foreground">
              {t("since", {
                role: t(`roleDescription.${coach.coachRole}`),
                date: format.dateTime(new Date(coach.since), "day"),
              })}
            </span>
          </span>
        </div>
        {canChange && !editing ? (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t("changeFor", { topic: coach.topicName })}
              onClick={() => setEditing(true)}
            >
              {t("change")}
            </Button>
            <ConfirmButton
              size="sm"
              pending={remove.pending}
              destructive
              ariaLabel={t("removeFor", { topic: coach.topicName })}
              title={t("removeConfirmTitle", { topic: coach.topicName })}
              description={t("removeConfirmDescription", { name, topic: coach.topicName })}
              confirmLabel={t("remove")}
              onConfirm={(close) =>
                remove.run(
                  () => removeClientCoachAction({ clientId, topicId: coach.topicId }),
                  t("removed", { topic: coach.topicName }),
                  { onDone: close },
                )
              }
            >
              {t("remove")}
            </ConfirmButton>
          </div>
        ) : null}
      </div>
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const chosen = options.find((option) => option.id === selected)?.name || tc("unnamed");
            save.run(
              () => setClientCoachAction({ clientId, topicId: coach.topicId, coachId: selected }),
              t("changed", { topic: coach.topicName, name: chosen }),
              { onDone: () => setEditing(false) },
            );
          }}
        >
          <Label htmlFor={selectId}>{t("coachFor", { topic: coach.topicName })}</Label>
          <div className="flex flex-wrap gap-2">
            <select
              id={selectId}
              className={`${SELECT_CLASSES} sm:flex-1`}
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name || tc("unnamed")}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={save.pending || selected === coach.coachId}>
              {save.pending ? tc("actions.saving") : tc("actions.save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={save.pending}
              onClick={() => {
                setSelected(coach.coachId);
                setEditing(false);
              }}
            >
              {tc("actions.cancel")}
            </Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

/** "Aggiungi tema": scelto il tema, propone chi lo segue; gli altri restano selezionabili. */
function AddTopicForm({
  clientId,
  topics,
  options,
  topicCoaches,
  onClose,
}: {
  clientId: string;
  topics: Topic[];
  options: StaffOption[];
  topicCoaches: Record<string, string[]>;
  onClose: () => void;
}) {
  const t = useTranslations("clients.referenceCoaches");
  const tc = useTranslations("common");
  const topicId = useId();
  const coachId = useId();
  const { pending, run } = useServerAction();

  const suggestion = (topic: string) =>
    (topicCoaches[topic] ?? []).find((id) => options.some((option) => option.id === id)) ?? "";
  const firstTopic = topics[0]?.id ?? "";
  const [topic, setTopic] = useState(firstTopic);
  const [coach, setCoach] = useState(suggestion(firstTopic));
  const followers = new Set(topicCoaches[topic] ?? []);
  const topicName = topics.find((item) => item.id === topic)?.name ?? "";

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const name = options.find((option) => option.id === coach)?.name || tc("unnamed");
        run(
          () => setClientCoachAction({ clientId, topicId: topic, coachId: coach }),
          t("changed", { topic: topicName, name }),
          { onDone: onClose },
        );
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={topicId}>{t("topic")}</Label>
        <select
          id={topicId}
          className={SELECT_CLASSES}
          value={topic}
          onChange={(event) => {
            setTopic(event.target.value);
            setCoach(suggestion(event.target.value));
          }}
        >
          {topics.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={coachId}>{t("coach")}</Label>
        <select
          id={coachId}
          className={SELECT_CLASSES}
          value={coach}
          onChange={(event) => setCoach(event.target.value)}
        >
          <option value="" disabled>
            {t("chooseCoach")}
          </option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {followers.has(option.id)
                ? t("follows", { name: option.name || tc("unnamed"), topic: topicName })
                : option.name || tc("unnamed")}
            </option>
          ))}
        </select>
        <p className="text-sm text-muted-foreground">{t("suggestionHint")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !topic || !coach}>
          {pending ? tc("actions.saving") : t("save")}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
          {tc("actions.cancel")}
        </Button>
      </div>
    </form>
  );
}
