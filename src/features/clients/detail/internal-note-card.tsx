"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NOTE_MAX_LENGTH } from "@/lib/constants";
import { updateClientNoteAction } from "@/server/actions/clients.actions";

import { DetailCard } from "./detail-card";
import { useServerAction } from "@/components/use-server-action";
import { useTranslations } from "next-intl";

/** "Nota interna sul pacchetto" (A-04): la vedono solo le coach, mai il cliente. */
export function InternalNoteCard({ clientId, note }: { clientId: string; note: string }) {
  const t = useTranslations("clients.note");
  const tc = useTranslations("common.actions");
  const [value, setValue] = useState(note);
  const [saved, setSaved] = useState(note);
  const { pending, run } = useServerAction();
  // La nota salvata è cambiata (es. da un'altra coach): se non stai scrivendo, si aggiorna.
  if (note !== saved) {
    setSaved(note);
    if (value === saved) setValue(note);
  }
  const changed = value !== note;
  const tooLong = value.length > NOTE_MAX_LENGTH;

  return (
    <DetailCard title={t("title")}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => updateClientNoteAction({ clientId, note: value }), t("saved"));
        }}
      >
        <Label htmlFor="nota-interna">{t("label")}</Label>
        <Textarea
          id="nota-interna"
          rows={4}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-describedby="nota-interna-aiuto"
          aria-invalid={tooLong || undefined}
          placeholder={t("placeholder")}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="nota-interna-aiuto" className="text-sm text-muted-foreground">
            {t("hint", { length: value.length, max: NOTE_MAX_LENGTH })}
          </p>
          <Button type="submit" disabled={!changed || tooLong || pending}>
            {pending ? tc("saving") : t("submit")}
          </Button>
        </div>
      </form>
    </DetailCard>
  );
}
