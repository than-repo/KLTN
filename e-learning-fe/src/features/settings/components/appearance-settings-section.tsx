"use client";

import { useSyncExternalStore } from "react";
import {
  getThemePreference,
  setThemePreference,
  subscribeToThemePreference,
} from "@/lib/theme";

const sectionClasses = "rounded-xl border border-border bg-card p-4 sm:p-6";

const optionCardClasses =
  "flex flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between";

const actionButtonClasses =
  "inline-flex h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60";

export function AppearanceSettingsSection() {
  const preference = useSyncExternalStore(
    subscribeToThemePreference,
    getThemePreference,
    () => "system" as const,
  );

  return (
    <section className={sectionClasses}>
      <h2 className="text-xl font-semibold text-foreground">Appearance</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Customize how your learning dashboard looks and feels.
      </p>

      <div className="mt-6 space-y-4">
        <div className={optionCardClasses}>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-foreground">Theme</h3>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-primary">
                Display
              </span>
            </div>

            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Choose between light mode, dark mode, or your system default
              preference for a more comfortable learning experience.
            </p>
          </div>

          <select
            aria-label="Change theme"
            className={actionButtonClasses}
            value={preference}
            onChange={(event) => {
              const theme = event.target.value;
              if (theme === "light" || theme === "dark" || theme === "system") {
                setThemePreference(theme);
              }
            }}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="system">System</option>
          </select>
        </div>

        <div className={optionCardClasses}>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-foreground">Compact mode</h3>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                Coming soon
              </span>
            </div>

            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Reduce spacing across course pages, lesson lists, and learning
              tools so more content fits on your screen.
            </p>
          </div>

          <button className={actionButtonClasses} type="button" disabled>
            Coming soon
          </button>
        </div>
      </div>
    </section>
  );
}
