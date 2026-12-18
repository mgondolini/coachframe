import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Sviluppo",
  robots: { index: false, follow: false },
};

/** Le pagine sotto /dev esistono solo in sviluppo: in produzione rispondono 404. */
export default function DevLayout({ children }: LayoutProps<"/dev">) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
