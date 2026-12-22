"use client";

import Link from "next/link";

import { useAuth } from "@/features/auth/hooks/use-auth";

import { AccountSettingsSection } from "./account-settings-section";
import { AppearanceSettingsSection } from "./appearance-settings-section";
import { SecuritySettingsSection } from "./security-settings-section";

const tabs = [
  { id: "account", label: "Account", href: "/settings" },
  { id: "security", label: "Security", href: "/settings?tab=security" },
  { id: "appearance", label: "Appearance", href: "/settings?tab=appearance" },
] as const;

export function SettingsTabs({
  selectedTab,
}: {
  selectedTab?: string | string[];
}) {
  const activeTab = tabs.find((tab) => tab.id === selectedTab)?.id ?? "account";
  const { accessToken, replaceAccessToken, user } = useAuth();

  return (
    <div>
      <div className="rounded-xl border border-border bg-card p-2">
        <nav aria-label="Settings sections" className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;

            return (
              <Link
                key={tab.id}
                aria-current={isActive ? "page" : undefined}
                href={tab.href}
                replace
                scroll={false}
                className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-primary"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-4 lg:mt-6">
        {activeTab === "account" ? <AccountSettingsSection /> : null}

        {activeTab === "security" && accessToken ? (
          <SecuritySettingsSection
            accessToken={accessToken}
            email={user?.email}
            onAccessTokenChanged={replaceAccessToken}
          />
        ) : null}

        {activeTab === "appearance" ? <AppearanceSettingsSection /> : null}
      </div>
    </div>
  );
}
