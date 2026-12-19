import { Badge } from "@/components/ui/badge";
import { CLIENT_ACCOUNT_STATUS_LABELS, type ClientAccountStatus } from "@/lib/constants";

const VARIANTS = {
  to_invite: "outline",
  invited: "secondary",
  expired: "peach",
  active: "aqua",
  disabled: "destructive",
} as const satisfies Record<ClientAccountStatus, string>;

export function ClientStatusBadge({ status }: { status: ClientAccountStatus }) {
  return <Badge variant={VARIANTS[status]}>{CLIENT_ACCOUNT_STATUS_LABELS[status]}</Badge>;
}
