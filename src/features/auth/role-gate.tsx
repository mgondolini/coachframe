import type { ReactNode } from "react";

import type { Role } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";

/**
 * Mostra il contenuto solo ai ruoli indicati, altrimenti reindirizza. Secondo livello dopo il
 * proxy: protegge ogni pagina dell'area anche se il proxy venisse saltato.
 */
export async function RoleGate({
  roles,
  children,
}: {
  roles: readonly Role[];
  children: ReactNode;
}) {
  await requireUser(roles);
  return children;
}
