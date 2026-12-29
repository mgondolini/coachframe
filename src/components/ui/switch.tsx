"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

type SwitchProps = Omit<React.ComponentProps<"button">, "onChange" | "role"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

/**
 * Interruttore acceso/spento: pulsante con role="switch", area di 44 px. Acceso: binario Deep
 * Green con il pallino Lime; spento: binario grigio con il pallino bianco.
 */
export function Switch({ checked, onCheckedChange, className, disabled, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "flex h-7 w-12 items-center rounded-full p-1 transition-colors",
          checked ? "justify-end bg-brand" : "justify-start bg-muted-foreground",
        )}
      >
        <span className={cn("size-5 rounded-full shadow-sm", checked ? "bg-cta" : "bg-card")} />
      </span>
    </button>
  );
}
