"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { apiRequest } from "@/lib/api/client";
import { getSpringApiBaseUrl } from "@/lib/config/env";

export type Option = { id: string; name: string };
export type Page<T> = { items: T[]; total: number; page: number; size: number };

export function useDirectory<T>(path: string, delay = 0) {
  const { accessToken } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    token: string;
    attempt: number;
    data?: T;
    failed?: boolean;
  }>();

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    const key = { path, token: accessToken, attempt };
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiRequest<T>(
          getSpringApiBaseUrl() + "/api/" + path,
          {
            accessToken,
            signal: controller.signal,
            cache: "no-store",
          },
        );
        if (!controller.signal.aborted) setResult({ ...key, data });
      } catch {
        if (!controller.signal.aborted) setResult({ ...key, failed: true });
      }
    }, delay);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, path, attempt, delay]);

  const current =
    result?.path === path &&
    result.token === accessToken &&
    result.attempt === attempt
      ? result
      : undefined;
  return {
    data: current?.data,
    failed: current?.failed,
    retry: () => setAttempt((n) => n + 1),
  };
}

export function useDirectoryFilters() {
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    categoryId: "",
    sort: "CREATED",
    direction: "DESC",
    page: 0,
  });
  function update(change: Partial<typeof filters>) {
    setFilters((previous) => ({ ...previous, page: 0, ...change }));
  }
  const { search, status, page } = filters;
  const params = new URLSearchParams({ page: String(page), size: "10" });
  if (search.trim()) params.set("search", search.trim());
  if (status) params.set("status", status);
  return { filters, update, params };
}
