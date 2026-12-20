export { TablePagination as AdminPagination } from "@/components/ui/table-pagination";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

export const adminPrimaryButton = `${buttonBase} bg-primary text-primary-foreground hover:bg-primary-focus`;
export const adminSecondaryButton = `${buttonBase} border border-border bg-card text-primary hover:bg-muted`;
export const adminDangerButton = `${buttonBase} border border-border bg-card text-danger hover:border-danger/40 hover:bg-danger/10`;
export const adminField =
  "min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:bg-muted disabled:text-muted-foreground";
