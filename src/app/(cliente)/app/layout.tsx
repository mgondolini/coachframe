import { ClienteShell } from "@/features/cliente/cliente-shell";
import { CLIENTE_NAV } from "@/features/cliente/cliente-navigation";

export default function ClienteLayout({ children }: LayoutProps<"/app">) {
  return <ClienteShell items={CLIENTE_NAV}>{children}</ClienteShell>;
}
