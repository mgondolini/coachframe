"use client";

import { MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { prepareWhatsAppWindow } from "@/lib/whatsapp-window";
import { sendInviteAction } from "@/server/actions/clients.actions";

type SendInviteButtonProps = {
  clientId: string;
  clientName: string;
  /** Già invitato: il pulsante crea un nuovo link e annulla il precedente. */
  resend?: boolean;
  /** Testo al posto di quello predefinito (es. "Invia nuovo link su WhatsApp"). */
  label?: string;
  size?: "default" | "sm" | "lg";
};

/**
 * "Invia invito su WhatsApp" (N-01, N-02): genera il link e apre WhatsApp con il messaggio.
 * La finestra si apre subito al clic, altrimenti il browser la bloccherebbe.
 */
export function SendInviteButton({
  clientId,
  clientName,
  resend = false,
  label,
  size = "default",
}: SendInviteButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);

  function handleClick() {
    setFallbackUrl(null);
    const whatsApp = prepareWhatsAppWindow();
    startTransition(async () => {
      const result = await sendInviteAction(clientId);
      if (!result.ok) {
        whatsApp.close();
        toast.error(result.error);
        return;
      }
      if (!whatsApp.open(result.data.whatsAppUrl)) setFallbackUrl(result.data.whatsAppUrl);
      toast.success(`Link per ${clientName} pronto: invialo da WhatsApp.`);
      router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button type="button" size={size} disabled={pending} onClick={handleClick}>
        <MessageCircle aria-hidden data-icon="inline-start" />
        {pending
          ? "Preparazione…"
          : (label ?? (resend ? "Invia nuovo link" : "Invia invito su WhatsApp"))}
      </Button>
      {fallbackUrl ? (
        <a
          href={fallbackUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline underline-offset-4"
        >
          Il browser ha bloccato WhatsApp: aprilo da qui
        </a>
      ) : null}
    </span>
  );
}
