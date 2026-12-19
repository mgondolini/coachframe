"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { ModuleOption } from "@/lib/modules";

import { VideoDialog } from "./video-dialog";

/** "Aggiungi video": apre la modale con il modulo della pagina già scelto. */
export function AddVideoButton({
  modules,
  defaultModuleId,
}: {
  modules: ModuleOption[];
  defaultModuleId: string;
}) {
  const t = useTranslations("videos");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus aria-hidden data-icon="inline-start" />
        {t("addVideo")}
      </Button>
      <VideoDialog
        open={open}
        onOpenChange={setOpen}
        modules={modules}
        defaultModuleId={defaultModuleId}
      />
    </>
  );
}
