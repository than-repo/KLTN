"use client";

import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/hooks/use-auth";

import { collectAdminPages, unwrapData } from "../api/admin-query";
import { getAllAdminUsers } from "../api/admin-user-api";
import {
  flattenCategories,
  normalizeAdminCategory,
} from "../api/admin-api-helpers";
import { getAdminCategories } from "../api/admin-category-api";
import {
  getAdminReviewerCategories,
  replaceAdminReviewerCategories,
} from "../api/admin-reviewer-category-api";
import type { AdminCourseCategory } from "../types/admin-category";
import type { ReviewerCategoryAuthorizations } from "../types/admin-reviewer-category";
import type { AdminUser } from "../types/admin-user";
import { getErrorMessage } from "../utils/admin-format";
import { AdminStatusMessage } from "./admin-modal";

import {
  adminField,
  adminPrimaryButton,
  adminSecondaryButton,
} from "./admin-controls";

export function AdminReviewerCategoriesContent() {
  const { accessToken, status } = useAuth();

  const [reviewers, setReviewers] = useState<AdminUser[]>([]);
  const [categories, setCategories] = useState<AdminCourseCategory[]>([]);

  const [selectedReviewerId, setSelectedReviewerId] = useState("");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);

  const [reviewerSearch, setReviewerSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [authorizationLoading, setAuthorizationLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedReviewer = reviewers.find(
    (reviewer) => reviewer.id === selectedReviewerId,
  );

  const filteredReviewers = useMemo(() => {
    const keyword = reviewerSearch.trim().toLowerCase();

    return reviewers.filter((reviewer) => {
      if (reviewer.role !== "REVIEWER") {
        return false;
      }

      if (!keyword) {
        return true;
      }

      return `${reviewer.fullName} ${reviewer.email}`
        .toLowerCase()
        .includes(keyword);
    });
  }, [reviewerSearch, reviewers]);

  const filteredCategories = useMemo(() => {
    const keyword = categorySearch.trim().toLowerCase();

    if (!keyword) {
      return categories;
    }

    return categories.filter((category) =>
      `${category.name} ${category.slug}`.toLowerCase().includes(keyword),
    );
  }, [categories, categorySearch]);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) {
      return;
    }

    let cancelled = false;

    async function loadInitialData() {
      setLoading(true);
      setErrorMessage(null);

      try {
        const [reviewerList, categoryList] = await Promise.all([
          getAllAdminUsers(accessToken!, "REVIEWER"),
          collectAdminPages((page) =>
            getAdminCategories({ limit: 100, page }, accessToken!),
          ),
        ]);

        if (cancelled) {
          return;
        }

        setReviewers(reviewerList);
        setCategories(
          flattenCategories(categoryList).map(normalizeAdminCategory),
        );
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            getErrorMessage(error, "Failed to load reviewers and categories."),
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInitialData();

    return () => {
      cancelled = true;
    };
  }, [accessToken, status]);

  useEffect(() => {
    if (!selectedReviewerId) {
      return;
    }

    if (status !== "authenticated" || !accessToken) {
      return;
    }

    let cancelled = false;

    async function loadAuthorizations() {
      setAuthorizationLoading(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      try {
        const payload = await getAdminReviewerCategories(
          selectedReviewerId,
          accessToken!,
        );

        if (cancelled) {
          return;
        }

        const data = unwrapData<ReviewerCategoryAuthorizations>(payload);

        setSelectedCategoryIds(
          Array.isArray(data?.categories)
            ? data.categories.map((category) => category.id)
            : [],
        );
      } catch (error) {
        if (cancelled) {
          return;
        }

        setSelectedCategoryIds([]);
        setErrorMessage(
          getErrorMessage(
            error,
            "Failed to load reviewer category authorizations.",
          ),
        );
      } finally {
        if (!cancelled) {
          setAuthorizationLoading(false);
        }
      }
    }

    void loadAuthorizations();

    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedReviewerId, status]);

  function handleSelectReviewer(reviewerId: string) {
    setSelectedReviewerId(reviewerId);
  }

  function toggleCategory(categoryId: string) {
    setSuccessMessage(null);
    setSelectedCategoryIds((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId],
    );
  }

  function selectAllVisible() {
    setSuccessMessage(null);
    setSelectedCategoryIds((current) =>
      Array.from(
        new Set([...current, ...filteredCategories.map((item) => item.id)]),
      ),
    );
  }

  function clearAll() {
    setSuccessMessage(null);
    setSelectedCategoryIds([]);
  }

  async function handleSave() {
    if (!selectedReviewerId) {
      setErrorMessage("Please select a reviewer first.");
      return;
    }

    if (!accessToken) {
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await replaceAdminReviewerCategories(
        selectedReviewerId,
        { categoryIds: selectedCategoryIds },
        accessToken,
      );

      setSuccessMessage("Reviewer category authorizations saved successfully.");
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          "Failed to save reviewer category authorizations.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-4">
      {errorMessage ? (
        <AdminStatusMessage variant="error">{errorMessage}</AdminStatusMessage>
      ) : null}
      {successMessage ? (
        <AdminStatusMessage variant="success">
          {successMessage}
        </AdminStatusMessage>
      ) : null}

      {loading ? (
        <section className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground" role="status">
            Loading reviewer authorizations…
          </p>
        </section>
      ) : (
        <div className="grid min-w-0 gap-4 @3xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] @3xl:gap-y-0">
          <section className="grid min-w-0 rounded-xl border border-border bg-card @3xl:row-span-2 @3xl:grid-rows-subgrid">
            <header className="flex flex-col justify-between gap-3 border-b border-border p-4">
              <div>
                <h2 className="text-base font-semibold">Reviewers</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose a reviewer to manage category permissions.
                </p>
              </div>
              <label className="grid min-w-0 gap-1 text-sm font-medium">
                Search reviewers
                <input
                  className={adminField}
                  onChange={(event) => setReviewerSearch(event.target.value)}
                  type="search"
                  value={reviewerSearch}
                />
              </label>
            </header>

            <div className="max-h-56 space-y-1 overflow-y-auto p-2 @3xl:max-h-96">
              {filteredReviewers.length === 0 ? (
                <p className="p-2 text-sm text-muted-foreground">
                  No reviewers found.
                </p>
              ) : (
                filteredReviewers.map((reviewer) => {
                  const active = reviewer.id === selectedReviewerId;

                  return (
                    <button
                      aria-pressed={active}
                      className={`block min-h-11 w-full rounded-lg px-2 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : "hover:bg-muted"
                      }`}
                      key={reviewer.id}
                      onClick={() => handleSelectReviewer(reviewer.id)}
                      type="button"
                    >
                      <p className="text-sm font-semibold [overflow-wrap:anywhere]">
                        {reviewer.fullName || "Unnamed reviewer"}
                      </p>
                      <p
                        className={`truncate text-xs ${
                          active
                            ? "text-primary-foreground/80"
                            : "text-muted-foreground"
                        }`}
                      >
                        {reviewer.email}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section className="grid min-w-0 rounded-xl border border-border bg-card @3xl:row-span-2 @3xl:grid-rows-subgrid">
            <header className="flex flex-col justify-between gap-3 border-b border-border p-4">
              <div>
                <h2 className="text-base font-semibold">
                  Authorized Categories
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {selectedReviewer ? (
                    <>
                      Managing permissions for{" "}
                      <span className="font-medium text-foreground [overflow-wrap:anywhere]">
                        {selectedReviewer.fullName ||
                          selectedReviewer.email ||
                          "this reviewer"}
                      </span>
                    </>
                  ) : (
                    "Manage which categories the reviewer can access."
                  )}
                </p>
              </div>

              <div className="grid min-w-0 gap-2 @sm:grid-cols-[minmax(0,1fr)_auto] @sm:items-end">
                <label className="grid min-w-0 gap-1 text-sm font-medium">
                  Search categories
                  <input
                    className={adminField}
                    onChange={(event) => setCategorySearch(event.target.value)}
                    type="search"
                    value={categorySearch}
                  />
                </label>
                <p className="text-sm text-muted-foreground @sm:flex @sm:min-h-11 @sm:items-center @sm:gap-1">
                  Selected:{" "}
                  <span className="font-semibold text-foreground">
                    {selectedCategoryIds.length}
                  </span>
                </p>
              </div>
            </header>

            <div className="flex min-w-0 flex-col">
              <div className="flex-1 p-4 @3xl:max-h-96 @3xl:overflow-y-auto">
                {!selectedReviewerId ? (
                  <div className="rounded-lg bg-muted px-4 py-4">
                    <p className="text-sm text-muted-foreground">
                      Select a reviewer to view their categories.
                    </p>
                  </div>
                ) : authorizationLoading ? (
                  <p className="text-sm text-muted-foreground">
                    Loading reviewer permissions...
                  </p>
                ) : filteredCategories.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No categories found.
                  </p>
                ) : (
                  <div className="grid min-w-0 gap-2 @5xl:grid-cols-2">
                    {filteredCategories.map((category) => {
                      const checked = selectedCategoryIds.includes(category.id);
                      const inactive = category.isActive === false;

                      return (
                        <label
                          className={`flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded-lg border p-3 has-focus-visible:outline-2 has-focus-visible:outline-ring transition-colors ${
                            checked
                              ? "border-primary bg-primary/5"
                              : "border-border bg-card hover:bg-muted/50"
                          }`}
                          key={category.id}
                        >
                          <input
                            checked={checked}
                            className="mt-1"
                            onChange={() => toggleCategory(category.id)}
                            type="checkbox"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold [overflow-wrap:anywhere]">
                                {category.name}
                              </p>
                              {inactive ? (
                                <Badge variant="neutral">Inactive</Badge>
                              ) : null}
                            </div>
                            <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                              {category.slug}
                            </p>
                            {category.description ? (
                              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                {category.description}
                              </p>
                            ) : null}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="mt-auto flex flex-wrap gap-2 border-t border-border p-4">
                <button
                  className={adminSecondaryButton}
                  disabled={!selectedReviewerId}
                  onClick={selectAllVisible}
                  type="button"
                >
                  Select visible
                </button>
                <button
                  className={adminSecondaryButton}
                  disabled={!selectedReviewerId}
                  onClick={clearAll}
                  type="button"
                >
                  Clear selection
                </button>
                <button
                  className={`${adminPrimaryButton} @sm:ml-auto`}
                  disabled={!selectedReviewerId || saving}
                  onClick={() => void handleSave()}
                  type="button"
                >
                  {saving ? "Saving..." : "Save authorizations"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
