import { NavLink } from "./nav-link";
import type { NavItem } from "./nav-types";

type SidebarNavProps = {
  items: NavItem[];
  label: string;
};

export function SidebarNav({ items, label }: SidebarNavProps) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label}>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.href}>
            <NavLink item={item} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
