"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { AvatarPicker } from "@/components/avatar-picker";
import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import { updateAvatarAction } from "@/server/actions/profile.actions";

export function AvatarForm({ currentUrl }: { currentUrl: string | null }) {
  const router = useRouter();
  const [image, setImage] = useState<Blob | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    if (!image) return;
    const formData = new FormData();
    formData.set("avatar", new File([image], "avatar", { type: image.type }));
    setMessage(null);
    startTransition(async () => {
      const result = await updateAvatarAction(formData);
      if (result.ok) {
        setMessage({ tone: "success", text: "Foto aggiornata." });
        setImage(null);
        router.refresh();
      } else {
        setMessage({ tone: "error", text: result.error });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}
      <AvatarPicker label="Foto del profilo" currentUrl={currentUrl} onChange={setImage} />
      <div>
        <Button type="button" disabled={!image || pending} onClick={save}>
          {pending ? "Salvataggio…" : "Salva la foto"}
        </Button>
      </div>
    </div>
  );
}
