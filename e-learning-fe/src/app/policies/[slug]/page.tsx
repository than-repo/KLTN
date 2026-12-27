import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { LearningLibraryShell } from "@/app/_components/learning-library-shell";
import { policies } from "../content";
import { policyLinks } from "../links";

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return Object.keys(policies).map((slug) => ({ slug }));
}

function getPolicy(slug: string) {
  const link = policyLinks.find(({ href }) => href === `/policies/${slug}`);
  if (!link || !policies[slug]) notFound();
  return { ...policies[slug], ...link };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const policy = getPolicy((await params).slug);
  return {
    title: `${policy.label} | E-Learning System`,
    description: policy.summary,
  };
}

export default async function PolicyPage({ params }: PageProps) {
  const policy = getPolicy((await params).slug);
  return (
    <LearningLibraryShell
      compact
      page="marketplace-policy"
      title={policy.label}
    >
      <div className="wrap learning-wrap grid items-start gap-6 py-6 md:grid-cols-[minmax(210px,0.36fr)_1fr] md:gap-10 md:py-10">
        <nav
          aria-label="Marketplace policies"
          className="grid grid-cols-2 gap-1 md:sticky md:top-28 md:grid-cols-1"
        >
          {policyLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={href === policy.href ? "page" : undefined}
              className="flex min-h-12 items-center rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-background sm:px-4"
            >
              {label}
            </Link>
          ))}
        </nav>
        <article className="min-w-0 max-w-[76ch]">
          <p className="text-lg leading-8 text-muted-foreground">
            {policy.summary}
          </p>
          {policy.sections.map(({ heading, paragraphs }) => (
            <section key={heading} className="mt-6 border-t border-border pt-6">
              <h2 className="text-xl font-semibold tracking-tight">
                {heading}
              </h2>
              {paragraphs.map((text) => (
                <p key={text} className="mt-3 leading-7">
                  {text}
                </p>
              ))}
            </section>
          ))}
          <Link
            href={policy.action.href}
            className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline"
          >
            {policy.action.label}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <aside className="mt-6 rounded-xl bg-muted p-5">
            <h2 className="font-semibold">Further reading</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              These links provide background. Other platforms set their own
              rules for their services.
            </p>
            <ul className="mt-2">
              {policy.references.map(({ label, href }) => (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary underline underline-offset-4"
                  >
                    {label}
                    <ArrowUpRight
                      className="shrink-0"
                      size={16}
                      aria-hidden="true"
                    />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </article>
      </div>
    </LearningLibraryShell>
  );
}
