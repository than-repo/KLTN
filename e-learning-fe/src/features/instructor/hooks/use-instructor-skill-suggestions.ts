"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { suggestInstructorCourseSkills } from "../api/instructor-skill-api";
import type { SuggestSkillResult } from "../types/instructor-skill";

type SearchResult = {
  queryKey: string;
  results: SuggestSkillResult[];
  error: string;
};

const emptyResults: SuggestSkillResult[] = [];

export function useInstructorSkillSuggestions(
  courseId: string,
  searchQuery: string,
) {
  const { accessToken, status } = useAuth();
  const query = searchQuery.trim();
  const queryKey = JSON.stringify([courseId, query]);
  const [search, setSearch] = useState<SearchResult>();

  useEffect(() => {
    if (!query || !accessToken || status !== "authenticated") return;

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const results = await suggestInstructorCourseSkills(
          courseId,
          { keywords: [query], limit: 20 },
          accessToken,
        );
        if (active) setSearch({ queryKey, results, error: "" });
      } catch {
        if (active)
          setSearch({
            queryKey,
            results: [],
            error: "Could not load skill suggestions. Try searching again.",
          });
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [accessToken, courseId, query, queryKey, status]);

  const current = query && search?.queryKey === queryKey ? search : undefined;
  return {
    suggestions: current?.results ?? emptyResults,
    suggestionsLoading: Boolean(
      query && accessToken && status === "authenticated" && !current,
    ),
    suggestionsError: current?.error ?? "",
  };
}
