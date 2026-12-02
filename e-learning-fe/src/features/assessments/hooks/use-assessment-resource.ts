"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Request<T> = () => Promise<T>;

type Snapshot<T> = {
  request: Request<T>;
  data: T | null;
  error: string | null;
  pending: boolean;
};

export function useAssessmentResource<T>(
  request: Request<T> | null,
  fallbackError: string,
) {
  const [snapshot, setSnapshot] = useState<Snapshot<T> | null>(null);
  const version = useRef(0);
  const current = snapshot?.request === request ? snapshot : null;

  const run = useCallback(() => {
    if (!request) return Promise.resolve();
    const id = ++version.current;

    return request()
      .then((data) => {
        if (id === version.current) {
          setSnapshot({ request, data, error: null, pending: false });
        }
      })
      .catch((error: unknown) => {
        if (id === version.current) {
          setSnapshot({
            request,
            data: null,
            error: error instanceof Error ? error.message : fallbackError,
            pending: false,
          });
        }
      });
  }, [fallbackError, request]);

  useEffect(() => {
    void run();

    return () => {
      version.current += 1;
    };
  }, [run]);

  const refetch = useCallback(() => {
    if (request) {
      setSnapshot((previous) => ({
        request,
        data: previous?.request === request ? previous.data : null,
        error: null,
        pending: true,
      }));
    }
    return run();
  }, [request, run]);

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    isLoading: request !== null && (current?.pending ?? true),
    refetch,
  };
}
