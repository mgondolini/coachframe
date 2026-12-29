import Link from "next/link";

import { BrandLogo } from "@/components/layout/brand-logo";
import { Skeleton } from "@/components/ui/skeleton";
import { getBranding } from "@/server/services/settings.service";

type BrandProps = {
  href: string;
};

/**
 * Nome e logo dello studio in alto nei layout (A-15, A-16), letti dal database a ogni
 * richiesta: riporta alla home dell'area. Senza logo caricato, le foglie del marchio.
 * Va dentro un <Suspense> (vedi BrandSkeleton).
 */
export async function Brand({ href }: BrandProps) {
  const { appName, logoUrl } = await getBranding();
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-1 text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <BrandLogo name={appName} logoUrl={logoUrl} />
    </Link>
  );
}

/** Logo sopra le pagine di accesso (login, invito): senza link. Va dentro un <Suspense>. */
export async function BrandMark() {
  const { appName, logoUrl } = await getBranding();
  return (
    <p className="flex min-h-11 items-center text-foreground">
      <BrandLogo name={appName} logoUrl={logoUrl} />
    </p>
  );
}

export function BrandSkeleton() {
  return <Skeleton className="h-11 w-40 rounded-lg" />;
}
