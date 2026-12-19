"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import { formatPhone } from "@/lib/phone";
import { updatePhoneAction } from "@/server/actions/profile.actions";
import {
  type StaffPhoneInput,
  type StaffPhoneOutput,
  staffPhoneSchema,
} from "@/server/validation/profile.schema";

/** Cellulare dello staff: i clienti lo usano per "Chiedi alla coach" su WhatsApp. */
export function PhoneForm({ phone }: { phone: string | null }) {
  const t = useTranslations("profile.phoneForm");
  const errorText = useErrorText();
  const router = useRouter();
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<StaffPhoneInput, unknown, StaffPhoneOutput>({
    resolver: zodResolver(staffPhoneSchema),
    defaultValues: { phone: phone ? formatPhone(phone) : "" },
  });

  const onSubmit = handleSubmit((values) => {
    setMessage(null);
    startTransition(async () => {
      const result = await updatePhoneAction(values);
      if (result.ok) {
        setMessage({ tone: "success", text: t("saved") });
        router.refresh();
      } else {
        setMessage({ tone: "error", text: errorText(result.error) ?? "" });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}
      <FormField
        id="profilo-cellulare"
        label={t("label")}
        hint={t("hint")}
        type="tel"
        autoComplete="tel"
        error={errors.phone?.message}
        {...register("phone")}
      />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? t("submitting") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
