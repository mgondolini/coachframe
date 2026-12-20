"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { TopicBadge, topicColorClass } from "@/components/topic-badge";
import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import { TOPIC_COLORS, TOPIC_NAME_MAX_LENGTH, type TopicColor } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { createTopicAction, updateTopicAction } from "@/server/actions/topics.actions";
import { type TopicInput, type TopicOutput, topicSchema } from "@/server/validation/topics.schema";

type TopicFormProps = {
  /** Senza tema: "Nuovo tema". Con il tema: modifica di nome e colore. */
  topic?: { id: string; name: string; color: TopicColor };
  onDone?: () => void;
};

/** Nome, colore della palette e anteprima del chip (A-12). */
export function TopicForm({ topic, onDone }: TopicFormProps) {
  const t = useTranslations("topics.form");
  const tc = useTranslations("topics.colors");
  const errorText = useErrorText();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const defaults: TopicInput = topic
    ? { name: topic.name, color: topic.color }
    : { name: "", color: "wisteria" };
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<TopicInput, unknown, TopicOutput>({
    resolver: zodResolver(topicSchema),
    defaultValues: defaults,
  });
  const name = useWatch({ control, name: "name" }) ?? "";
  const color = useWatch({ control, name: "color" }) ?? "wisteria";
  const idPrefix = topic ? `tema-${topic.id}` : "nuovo-tema";

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = topic
        ? await updateTopicAction({ ...values, topicId: topic.id })
        : await createTopicAction(values);
      if (!result.ok) return setServerError(errorText(result.error) ?? null);
      toast.success(topic ? t("updated") : t("created", { name: values.name }));
      if (!topic) reset(defaults);
      onDone?.();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
      <FormField
        id={`${idPrefix}-nome`}
        label={t("name")}
        placeholder={t("namePlaceholder")}
        autoComplete="off"
        maxLength={TOPIC_NAME_MAX_LENGTH}
        hint={t("nameHint", { count: name.length, max: TOPIC_NAME_MAX_LENGTH })}
        error={errors.name?.message}
        {...register("name")}
      />
      <Controller
        control={control}
        name="color"
        render={({ field }) => (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("color")}</legend>
            <div className="flex flex-wrap gap-2">
              {TOPIC_COLORS.map((value) => (
                <label
                  key={value}
                  className={cn(
                    "flex size-11 cursor-pointer items-center justify-center rounded-full border has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    topicColorClass(value),
                    field.value === value ? "border-[3px] border-foreground" : "border-border",
                  )}
                >
                  <input
                    type="radio"
                    name={field.name}
                    value={value}
                    checked={field.value === value}
                    onChange={() => field.onChange(value)}
                    className="sr-only"
                  />
                  <span className="sr-only">{tc(value)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("preview")}</span>
        <TopicBadge name={name.trim() || t("previewPlaceholder")} color={color} />
      </div>
      <Button type="submit" disabled={pending} className="min-h-11 self-stretch sm:self-start">
        {pending ? t("saving") : topic ? t("save") : t("add")}
      </Button>
    </form>
  );
}
