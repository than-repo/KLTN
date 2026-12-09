import Image from "next/image";

export function ProfileAvatar({
  name,
  src,
}: {
  name: string;
  src?: string | null;
}) {
  const names = name.trim().split(/\s+/u);
  const initials =
    [names[0], names.length > 1 ? names.at(-1) : undefined]
      .map((part) => Array.from(part ?? "")[0])
      .join("")
      .toUpperCase() || "U";

  return src ? (
    <Image
      alt=""
      className="size-16 shrink-0 rounded-full border border-border bg-muted object-cover sm:size-20"
      height={80}
      src={src}
      unoptimized
      width={80}
    />
  ) : (
    <span
      aria-hidden="true"
      className="grid size-16 shrink-0 place-items-center rounded-full border border-border bg-muted text-xl font-semibold text-ink-muted sm:size-20 sm:text-2xl"
    >
      {initials}
    </span>
  );
}
