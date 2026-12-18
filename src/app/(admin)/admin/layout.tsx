import { AdminShell } from "@/features/admin/admin-shell";
import { ADMIN_NAV } from "@/features/admin/admin-navigation";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell items={ADMIN_NAV}>{children}</AdminShell>;
}
