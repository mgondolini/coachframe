import { Badge } from "@/components/ui/badge";
import { type ClientAccountStatus } from "@/lib/constants";
import { useTranslations } from "next-intl";
import { enumKey } from "@/i18n/keys";

const VARIANTS = {
  to_invite: "outline",
  invited: "secondary",
  expired: "sand",
  active: "success",
  disabled: "destructive",
} as const satisfies Record<ClientAccountStatus, string>;

export function ClientStatusBadge({ status }: { status: ClientAccountStatus }) {
  const t = useTranslations("clients.accountStatus");
  return <Badge variant={VARIANTS[status]}>{t(enumKey(status))}</Badge>;
}
