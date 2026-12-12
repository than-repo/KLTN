import { ArrowRight } from "lucide-react";

import { UtilityPageShell } from "@/components/layout/utility-page-shell";
import { ButtonLink } from "@/components/ui/button-link";

export default function NotFound() {
  return (
    <UtilityPageShell centered>
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-5 sm:p-8">
        <p className="text-sm font-semibold text-primary">Error 404</p>
        <h1
          className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
          id="page-title"
        >
          Page not found
        </h1>
        <p className="mt-3 leading-6 text-muted-foreground">
          The page you requested may have moved or been removed.
        </p>
        <div className="mt-6 grid gap-2 sm:flex">
          <ButtonLink
            className="gap-2 hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/courses"
          >
            Browse courses
            <ArrowRight aria-hidden="true" size={16} />
          </ButtonLink>
          <ButtonLink
            className="hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/"
            variant="secondary"
          >
            Go to homepage
          </ButtonLink>
        </div>
      </div>
    </UtilityPageShell>
  );
}
