"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TopicBadge } from "@/components/topic-badge";
import { useErrorText } from "@/i18n/use-error-text";
import { MODULE_DESCRIPTION_MAX_LENGTH, MODULE_TITLE_MAX_LENGTH } from "@/lib/constants";
import { createModuleAction, updateModuleAction } from "@/server/actions/modules.actions";
import {
  type ModuleInput,
  type ModuleOutput,
  moduleSchema,
} from "@/server/validation/modules.schema";

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";

export type ModuleDialogTopic = { id: string; name: string; color: string };

type ModuleDialogProps = {
  /** Pulsante che apre la modale. */
  trigger: ReactNode;
  /** Temi attivi da scegliere per un modulo principale. */
  topics: ModuleDialogTopic[];
} & (
  | { mode: "create"; parent: { id: string; title: string } | null }
  | {
      mode: "edit";
      module: {
        id: string;
        title: string;
        description: string;
        alwaysIncluded: boolean;
        isSubmodule: boolean;
        /** Tema attuale, anche se archiviato: resta finché non si cambia. */
        topic: ModuleDialogTopic | null;
      };
    }
);

/** "Nuovo modulo", "Nuovo sottomodulo" e "Modifica modulo" (A-09). */
export function ModuleDialog(props: ModuleDialogProps) {
  const t = useTranslations("videos.moduleDialog");
  const tc = useTranslations("common.actions");
  const errorText = useErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isSubmodule = props.mode === "create" ? props.parent !== null : props.module.isSubmodule;
  const defaults: ModuleInput =
    props.mode === "edit"
      ? {
          title: props.module.title,
          description: props.module.description,
          alwaysIncluded: props.module.alwaysIncluded,
          topicId: props.module.isSubmodule ? null : (props.module.topic?.id ?? null),
        }
      : { title: "", description: "", alwaysIncluded: false, topicId: null };
  const current = props.mode === "edit" ? props.module.topic : null;
  const topicOptions =
    current && !props.topics.some((topic) => topic.id === current.id)
      ? [...props.topics, current]
      : props.topics;
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<ModuleInput, unknown, ModuleOutput>({
    resolver: zodResolver(moduleSchema),
    defaultValues: defaults,
  });
  const title = useWatch({ control, name: "title" }) ?? "";
  const description = useWatch({ control, name: "description" }) ?? "";
  const topicId = useWatch({ control, name: "topicId" }) ?? null;
  const chosenTopic = topicOptions.find((topic) => topic.id === topicId) ?? null;
  const idPrefix = props.mode === "edit" ? `modulo-${props.module.id}` : "nuovo-modulo";

  function handleOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      reset(defaults);
      setServerError(null);
    }
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      if (props.mode === "create") {
        const result = await createModuleAction({ ...values, parentId: props.parent?.id ?? null });
        if (!result.ok) return setServerError(errorText(result.error) ?? null);
        toast.success(t("created", { title: result.data.title }));
        setOpen(false);
        reset(defaults);
        router.push(`/admin/video?modulo=${result.data.id}`);
        return;
      }
      const result = await updateModuleAction({ ...values, moduleId: props.module.id });
      if (!result.ok) return setServerError(errorText(result.error) ?? null);
      toast.success(t("updated"));
      setOpen(false);
      router.refresh();
    });
  });

  const heading =
    props.mode === "edit"
      ? t("editTitle")
      : props.parent
        ? t("createSubTitle", { parent: props.parent.title })
        : t("createTitle");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{props.trigger}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg">{heading}</DialogTitle>
            <DialogDescription className="text-base">{t("description")}</DialogDescription>
          </DialogHeader>
          {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
          <FormField
            id={`${idPrefix}-nome`}
            label={t("name")}
            autoComplete="off"
            maxLength={MODULE_TITLE_MAX_LENGTH}
            hint={t("nameHint", { count: title.length, max: MODULE_TITLE_MAX_LENGTH })}
            error={errors.title?.message}
            {...register("title")}
          />
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-descrizione`}>{t("descriptionLabel")}</Label>
            <Textarea
              id={`${idPrefix}-descrizione`}
              rows={3}
              maxLength={MODULE_DESCRIPTION_MAX_LENGTH}
              aria-describedby={`${idPrefix}-descrizione-nota`}
              aria-invalid={errors.description ? true : undefined}
              {...register("description")}
            />
            <p id={`${idPrefix}-descrizione-nota`} className="text-sm text-muted-foreground">
              {errors.description?.message
                ? errorText(errors.description.message)
                : t("descriptionHint", {
                    count: description.length,
                    max: MODULE_DESCRIPTION_MAX_LENGTH,
                  })}
            </p>
          </div>
          {isSubmodule ? null : (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${idPrefix}-tema`}>{t("topic")}</Label>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  id={`${idPrefix}-tema`}
                  className={`${SELECT_CLASSES} flex-1`}
                  aria-describedby={`${idPrefix}-tema-nota`}
                  {...register("topicId", { setValueAs: (value) => value || null })}
                >
                  <option value="">{t("noTopic")}</option>
                  {topicOptions.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.id === current?.id && !props.topics.some((x) => x.id === topic.id)
                        ? t("archivedTopic", { name: topic.name })
                        : topic.name}
                    </option>
                  ))}
                </select>
                {chosenTopic ? (
                  <TopicBadge name={chosenTopic.name} color={chosenTopic.color} />
                ) : null}
              </div>
              <p id={`${idPrefix}-tema-nota`} className="text-sm text-muted-foreground">
                {t("topicHint")}
              </p>
            </div>
          )}
          {isSubmodule ? (
            <p className="text-sm text-muted-foreground">{t("subInherits")}</p>
          ) : (
            <div className="flex items-start gap-3">
              <input
                id={`${idPrefix}-sempre`}
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-brand"
                aria-describedby={`${idPrefix}-sempre-nota`}
                {...register("alwaysIncluded")}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${idPrefix}-sempre`} className="min-h-6">
                  {t("alwaysIncluded")}
                </Label>
                <p id={`${idPrefix}-sempre-nota`} className="text-sm text-muted-foreground">
                  {t("alwaysIncludedHint")}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" disabled={pending}>
                {tc("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? t("saving") : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
