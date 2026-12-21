"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { logoutAction } from "@/server/actions/auth.actions";

import { forgetPushDevice } from "@/lib/push-device";

/** "Esci dall'account": prima il dispositivo smette di ricevere le push di questo account. */
export function LogoutButton() {
  const t = useTranslations("profile");
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="self-start"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await forgetPushDevice();
          await logoutAction();
        })
      }
    >
      <LogOut aria-hidden data-icon="inline-start" />
      {t("logout")}
    </Button>
  );
}
