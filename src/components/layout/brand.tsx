import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton";
import { getBranding } from "@/server/services/settings.service";

type BrandProps = {
  href: string;
};

/**
 * Nome e logo dello studio in alto nei layout (A-15, A-16), letti dal database a ogni
 * richiesta: riporta alla home dell'area. Senza logo solo il nome, senza segnaposto.
 * Va dentro un <Suspense> (vedi BrandSkeleton).
 */
export async function Brand({ href }: BrandProps) {
  const { appName, logoUrl } = await getBranding();
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-1 text-xl font-semibold tracking-tight text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo dal bucket pubblico, già ritagliato
        <img
          src={logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-lg object-cover"
        />
      ) : null}
      <span className="truncate">{appName}</span>
    </Link>
  );
}

export function BrandSkeleton() {
  return <Skeleton className="h-11 w-40 rounded-lg" />;
}
