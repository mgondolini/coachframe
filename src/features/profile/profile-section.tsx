import type { ReactNode } from "react";

type ProfileSectionProps = {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
};

/** Riquadro della pagina Profilo, con un titolo h2 collegato alla sezione. */
export function ProfileSection({ id, title, description, children }: ProfileSectionProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <header className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold text-foreground">
          {title}
        </h2>
        {description ? <p className="text-base text-muted-foreground">{description}</p> : null}
      </header>
      {children}
    </section>
  );
}
