import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** Iniziali di nome e cognome, o la prima lettera dell'email (P-02). */
export function initials(fullName: string, fallback = ""): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback.slice(0, 1).toUpperCase() || "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

type UserAvatarProps = {
  name: string;
  imageUrl?: string | null;
  /** Testo per le iniziali se il nome è vuoto (es. l'email). */
  fallback?: string;
  className?: string;
};

/** Foto del profilo; senza foto, le iniziali. L'immagine è decorativa: il nome è accanto. */
export function UserAvatar({ name, imageUrl, fallback, className }: UserAvatarProps) {
  return (
    <Avatar className={className}>
      {imageUrl ? <AvatarImage src={imageUrl} alt="" /> : null}
      <AvatarFallback className={cn("bg-secondary font-semibold text-brand")}>
        {initials(name, fallback)}
      </AvatarFallback>
    </Avatar>
  );
}
