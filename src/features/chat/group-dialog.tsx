"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import { useErrorText } from "@/i18n/use-error-text";
import { CHAT_TITLE_MAX_LENGTH, GROUP_CONVERSATION_TYPES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  createGroupChatAction,
  searchChatPeopleAction,
  updateGroupChatAction,
} from "@/server/actions/chat.actions";
import type { ChatPerson } from "@/server/services/chat.service";
import {
  type GroupChatInput,
  type GroupChatOutput,
  groupChatSchema,
} from "@/server/validation/chat.schema";

import { notifyChatChanged } from "./chat-events";

type GroupDialogProps = {
  trigger: ReactNode;
  mode:
    | { kind: "create" }
    | {
        kind: "edit";
        conversationId: string;
        type: GroupChatOutput["type"];
        title: string;
        members: ChatPerson[];
      };
};

/**
 * "Nuovo gruppo" e "Modifica" (solo staff): gruppo, dove scrivono tutti, o annunci, dove
 * scrive solo lo staff. Chi crea o modifica la chat ne resta sempre membro.
 */
export function GroupDialog({ trigger, mode }: GroupDialogProps) {
  const t = useTranslations("chat.group");
  const tc = useTranslations("common.actions");
  const errorText = useErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const initialMembers = mode.kind === "edit" ? mode.members : [];
  const [chosen, setChosen] = useState<Map<string, ChatPerson>>(
    () => new Map(initialMembers.map((person) => [person.id, person])),
  );
  const defaults: GroupChatInput =
    mode.kind === "edit"
      ? { type: mode.type, title: mode.title, memberIds: [] }
      : { type: "group", title: "", memberIds: [] };
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GroupChatInput, unknown, GroupChatOutput>({
    resolver: zodResolver(groupChatSchema),
    defaultValues: defaults,
  });
  const idPrefix = mode.kind === "edit" ? `chat-${mode.conversationId}` : "nuovo-gruppo";

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(async () => {
      const result = await searchChatPeopleAction(query);
      if (result.ok) setPeople(result.data);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [open, query]);

  function handleOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      reset(defaults);
      setServerError(null);
      setQuery("");
      setChosen(new Map(initialMembers.map((person) => [person.id, person])));
    }
  }

  function toggle(person: ChatPerson) {
    setChosen((current) => {
      const next = new Map(current);
      if (next.has(person.id)) next.delete(person.id);
      else next.set(person.id, person);
      return next;
    });
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    const memberIds = [...chosen.keys()];
    startTransition(async () => {
      if (mode.kind === "create") {
        const result = await createGroupChatAction({ ...values, memberIds });
        if (!result.ok) return setServerError(errorText(result.error) ?? null);
        toast.success(t("created"));
        setOpen(false);
        reset(defaults);
        setChosen(new Map());
        notifyChatChanged();
        router.push(result.data);
        return;
      }
      const result = await updateGroupChatAction({
        conversationId: mode.conversationId,
        title: values.title,
        memberIds,
      });
      if (!result.ok) return setServerError(errorText(result.error) ?? null);
      toast.success(t("saved"));
      setOpen(false);
      notifyChatChanged();
      router.refresh();
    });
  });

  // Prima le persone scelte, poi le altre trovate con la ricerca.
  const listed = [
    ...[...chosen.values()].filter((person) =>
      person.name.toLocaleLowerCase("it").includes(query.trim().toLocaleLowerCase("it")),
    ),
    ...people.filter((person) => !chosen.has(person.id)),
  ];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg">
              {mode.kind === "edit" ? t("editTitle", { name: mode.title }) : t("createTitle")}
            </DialogTitle>
            <DialogDescription className="text-base">{t("membersHint")}</DialogDescription>
          </DialogHeader>
          {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}

          {mode.kind === "create" ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">{t("type")}</legend>
              {GROUP_CONVERSATION_TYPES.map((type) => (
                <label
                  key={type}
                  className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[14px] border p-3 has-checked:border-brand has-checked:bg-secondary"
                >
                  <input
                    type="radio"
                    value={type}
                    className="mt-1 size-4 accent-brand"
                    {...register("type")}
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">
                      {type === "group" ? t("typeGroup") : t("typeAnnouncements")}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {type === "group" ? t("typeGroupHint") : t("typeAnnouncementsHint")}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : null}

          <FormField
            id={`${idPrefix}-nome`}
            label={t("name")}
            autoComplete="off"
            maxLength={CHAT_TITLE_MAX_LENGTH}
            error={errors.title?.message}
            {...register("title")}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("members")}</legend>
            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-input px-3 focus-within:ring-3 focus-within:ring-ring/50">
              <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="sr-only">{t("searchMembers")}</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("searchMembers")}
                className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
            </label>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t("selected", { count: chosen.size })}
            </p>
            <ul className="flex max-h-64 flex-col overflow-y-auto rounded-[14px] border">
              {listed.map((person) => (
                <li key={person.id} className="border-b last:border-b-0">
                  <label
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2",
                      chosen.has(person.id) && "bg-secondary/60",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={chosen.has(person.id)}
                      onChange={() => toggle(person)}
                      className="size-4 accent-brand"
                    />
                    <UserAvatar name={person.name} imageUrl={person.avatarUrl} className="size-8" />
                    <span className="flex-1 truncate">{person.name}</span>
                  </label>
                </li>
              ))}
              {listed.length === 0 ? (
                <li className="px-3 py-4 text-sm text-muted-foreground">{t("noPeople")}</li>
              ) : null}
            </ul>
          </fieldset>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" className="min-h-11" disabled={pending}>
                {tc("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" className="min-h-11" disabled={pending}>
              {pending ? tc("wait") : mode.kind === "edit" ? tc("save") : t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
