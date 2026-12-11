"use client";

import { useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";

import { AccountSettingsSection } from "./account-settings-section";
import { AppearanceSettingsSection } from "./appearance-settings-section";
import { SecuritySettingsSection } from "./security-settings-section";

const tabs = [
  { id: "account", label: "Account" },
  { id: "security", label: "Security" },
  { id: "appearance", label: "Appearance" },
] as const;

type SettingsTab = (typeof tabs)[number]["id"];

export function SettingsTabs() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("account");
  const { accessToken, replaceAccessToken } = useAuth();

  return (
    <div>
      <div className="rounded-xl border border-border bg-card p-2">
        <nav aria-label="Settings sections" className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                aria-pressed={isActive}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-primary"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-4 lg:mt-6">
        {activeTab === "account" ? <AccountSettingsSection /> : null}

        {activeTab === "security" && accessToken ? (
          <SecuritySettingsSection
            accessToken={accessToken}
            onAccessTokenChanged={replaceAccessToken}
          />
        ) : null}

        {activeTab === "appearance" ? <AppearanceSettingsSection /> : null}
      </div>
    </div>
  );
}
