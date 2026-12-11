import Link from "next/link";

export function WishlistEmptyState() {
  return (
    <div className="rounded-xl border border-border bg-card px-5 py-10 text-center">
      <h3 className="text-xl font-semibold">Your wishlist is empty</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Save courses from the catalog to find them here later.
      </p>
      <Link
        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href="/courses"
      >
        Browse courses
      </Link>
    </div>
  );
}
