import { LEAF_LEFT, LEAF_RIGHT } from "@/lib/brand-mark";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  /** Nome dello studio, dalle impostazioni: mai scritto nei componenti. */
  name: string;
  /** Logo caricato in Impostazioni studio: se c'è, prende il posto delle foglie. */
  logoUrl?: string | null;
  className?: string;
};

/**
 * Divide il nome per il marchio: l'ultima parola che inizia con una maiuscola dopo una
 * minuscola ("WellUp" → "Well" + "Up") va in lime. Senza quel passaggio, tutto in un colore.
 */
export function splitWordmark(name: string): [string, string] {
  const match = name.match(/^(.*\p{Ll})(\p{Lu}[^\p{Lu}\s]*)$/u);
  return match?.[1] && match[2] ? [match[1], match[2]] : [name, ""];
}

/**
 * Logo dello studio (marchio WellUp): due foglie, testo in maiuscolo Montserrat 800 e la
 * parte finale in lime, l'unica eccezione alla regola "lime mai come testo". Il colore del
 * testo (foglia sinistra e prima parte del nome) è quello dell'elemento che lo contiene: Deep
 * Green su sfondo chiaro, bianco sul menu laterale scuro. Il logo è escluso dal controllo del contrasto
 * (WCAG 1.4.3: i logotipi non hanno requisiti), per questo ha data-brand-logo.
 */
export function BrandLogo({ name, logoUrl, className }: BrandLogoProps) {
  const [head, tail] = splitWordmark(name);
  return (
    <span data-brand-logo className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo dal bucket pubblico, già ritagliato
        <img
          src={logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0">
          <path d={LEAF_LEFT} className="fill-current" />
          <path d={LEAF_RIGHT} className="fill-cta" />
        </svg>
      )}
      <span className="truncate font-heading text-xl font-extrabold tracking-[-0.3px] uppercase">
        {head}
        {tail ? <span className="text-cta">{tail}</span> : null}
      </span>
    </span>
  );
}
