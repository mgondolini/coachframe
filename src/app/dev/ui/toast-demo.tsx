"use client";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function ToastDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => toast.success("Modulo salvato")}>
        Notifica di successo
      </Button>
      <Button variant="outline" onClick={() => toast.error("Non è stato possibile salvare")}>
        Notifica di errore
      </Button>
    </div>
  );
}
