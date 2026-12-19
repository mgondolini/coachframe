type AuthHeadingProps = {
  title: string;
  description?: string;
};

/** Titolo delle pagine di accesso. */
export function AuthHeading({ title, description }: AuthHeadingProps) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      {description ? <p className="text-base text-muted-foreground">{description}</p> : null}
    </header>
  );
}
