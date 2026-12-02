export function formatEnumLabel(value?: string | null) {
  const label = value?.trim();
  if (!label) return "-";

  return label
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
