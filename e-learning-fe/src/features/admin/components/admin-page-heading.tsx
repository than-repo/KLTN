export function AdminPageHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-4 grid gap-1 border-b border-border pb-4">
      <h1 className="text-2xl leading-tight font-semibold tracking-tight sm:text-[2rem]">
        {title}
      </h1>
      {description ? (
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      ) : null}
    </header>
  );
}
