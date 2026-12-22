import { redirect } from "next/navigation";

import { ROLE_HOME } from "@/lib/constants";

/** L'area cliente si apre sulla bacheca: /app resta valido per i vecchi link. */
export default function ClienteRootPage() {
  redirect(ROLE_HOME.client);
}
