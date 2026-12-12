import type { ReactNode } from "react";

import { BrandLink } from "./public-navbar/brand-link";

export function UtilityPageShell({
  children,
  centered = false,
}: {
  children: ReactNode;
  centered?: boolean;
}) {
  return (
    <>
      <header className="nav border-b border-border bg-card">
        <div className="wrap learning-wrap flex min-h-16 items-center [&>a]:min-h-11">
          <a
            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:z-10 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:outline-2 focus:outline-ring"
            href="#main-content"
          >
            Skip to content
          </a>
          <BrandLink label="E-Learning System" />
        </div>
      </header>
      <main
        className="grid flex-1"
        data-learning-utility
        id="main-content"
        tabIndex={-1}
      >
        <section
          aria-labelledby="page-title"
          className={`py-8 sm:py-12 ${centered ? "grid items-center" : ""}`}
        >
          <div className="wrap learning-wrap">{children}</div>
        </section>
      </main>
    </>
  );
}
