"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { getMyEnrollments } from "@/features/enrollments/api/enrollment-api";
import {
  addToWishlist,
  getWishlist,
  removeFromWishlist,
} from "@/features/wishlist/api/wishlist-api";
import type { WishlistItem } from "@/features/wishlist/types/wishlist";

type WishlistContextValue = {
  canManageWishlist: boolean;
  items: WishlistItem[];
  loading: boolean;
  error: string | null;
  successMessage: string | null;
  errorMessage: string | null;
  loadWishlist: () => Promise<void>;
  addToWishlist: (
    courseId: string,
  ) => Promise<{ courseId: string; added: boolean } | null>;
  removeFromWishlist: (
    courseId: string,
  ) => Promise<{ courseId: string; removed: boolean } | null>;
  isWishlisted: (courseId: string) => boolean;
  canSaveCourseFromCard: (courseId: string) => boolean;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

const emptyItems: WishlistItem[] = [];

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { accessToken, status, user } = useAuth();
  const pathname = usePathname();
  const learnerId =
    status === "authenticated" && accessToken && user?.role === "LEARNER"
      ? user.id
      : null;
  const [wishlistOwner, setWishlistOwner] = useState(learnerId);
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [courseCardOwnership, setCourseCardOwnership] = useState<{
    accessToken: string;
    courseIds: Set<string>;
    learnerId: string;
    pathname: string;
  } | null>(null);
  const sessionVersion = useRef(0);
  const requestPending = useRef(false);
  const listLoaded = useRef(false);
  const canManageWishlist = learnerId !== null;
  const showsCourseCards =
    pathname === "/" ||
    pathname === "/courses" ||
    /^\/users\/[^/]+$/.test(pathname);

  if (
    courseCardOwnership &&
    (courseCardOwnership.accessToken !== accessToken ||
      courseCardOwnership.learnerId !== learnerId ||
      courseCardOwnership.pathname !== pathname)
  ) {
    setCourseCardOwnership(null);
  }

  if (wishlistOwner !== learnerId) {
    setWishlistOwner(learnerId);
    setItems(emptyItems);
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
  }

  useLayoutEffect(() => {
    return () => {
      sessionVersion.current += 1;
      requestPending.current = false;
      listLoaded.current = false;
    };
  }, [learnerId]);

  const loadWishlist = useCallback(async () => {
    if (!learnerId || !accessToken || requestPending.current) {
      return;
    }

    const version = sessionVersion.current;
    requestPending.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await getWishlist(accessToken);
      if (version === sessionVersion.current) {
        listLoaded.current = true;
        setItems(response ?? emptyItems);
      }
    } catch (loadError) {
      if (version === sessionVersion.current) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load your wishlist.",
        );
      }
    } finally {
      if (version === sessionVersion.current) {
        requestPending.current = false;
        setLoading(false);
      }
    }
  }, [accessToken, learnerId]);

  useEffect(() => {
    const needsWishlist =
      showsCourseCards ||
      pathname === "/wishlist" ||
      /^\/courses\/[^/]+$/.test(pathname);

    if (!canManageWishlist || !needsWishlist || listLoaded.current) {
      return;
    }

    const timer = window.setTimeout(() => void loadWishlist(), 0);
    return () => window.clearTimeout(timer);
  }, [canManageWishlist, loadWishlist, pathname, showsCourseCards]);

  useEffect(() => {
    if (!learnerId || !accessToken || !showsCourseCards) return;

    const controller = new AbortController();
    const { signal } = controller;
    const token = accessToken;
    const owner = learnerId;

    async function loadOwnedCourses() {
      const courseIds = new Set<string>();
      let page = 1;
      let hasNextPage: boolean;
      do {
        const result = await getMyEnrollments(
          { limit: 50, page },
          token,
          signal,
        );
        if (signal.aborted) return;
        for (const enrollment of result.data) {
          if (
            enrollment.status === "ACTIVE" ||
            enrollment.status === "COMPLETED"
          ) {
            courseIds.add(enrollment.courseId);
          }
        }
        hasNextPage = result.meta.hasNextPage;
        page += 1;
      } while (hasNextPage);
      setCourseCardOwnership({
        accessToken: token,
        courseIds,
        learnerId: owner,
        pathname,
      });
    }

    // Leave the card action hidden if we cannot verify enrollment.
    const timer = window.setTimeout(
      () => void loadOwnedCourses().catch(() => {}),
      0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, learnerId, pathname, showsCourseCards]);

  const addCourse = useCallback(
    async (courseId: string) => {
      if (!learnerId || !accessToken || requestPending.current) {
        return null;
      }

      const version = sessionVersion.current;
      requestPending.current = true;
      setError(null);
      setLoading(true);
      try {
        const result = await addToWishlist(courseId, accessToken);
        if (version !== sessionVersion.current) {
          return null;
        }
        setItems((current) =>
          current.some((item) => item.courseId === result.courseId)
            ? current
            : [
                ...current,
                {
                  courseId: result.courseId,
                  createdAt: new Date().toISOString(),
                },
              ],
        );
        setSuccessMessage(
          result.added
            ? "Course added to your wishlist."
            : "This course is already in your wishlist.",
        );
        return result;
      } catch (addError) {
        if (version === sessionVersion.current) {
          setError(
            addError instanceof Error
              ? addError.message
              : "Failed to add course to your wishlist.",
          );
        }
        return null;
      } finally {
        if (version === sessionVersion.current) {
          requestPending.current = false;
          setLoading(false);
        }
      }
    },
    [accessToken, learnerId],
  );

  const removeCourse = useCallback(
    async (courseId: string) => {
      if (!learnerId || !accessToken || requestPending.current) {
        return null;
      }

      const version = sessionVersion.current;
      requestPending.current = true;
      setError(null);
      setLoading(true);
      try {
        const result = await removeFromWishlist(courseId, accessToken);
        if (version !== sessionVersion.current) {
          return null;
        }
        setItems((current) =>
          current.filter((item) => item.courseId !== result.courseId),
        );
        setSuccessMessage(
          result.removed
            ? "Course removed from your wishlist."
            : "This course was not in your wishlist.",
        );
        return result;
      } catch (removeError) {
        if (version === sessionVersion.current) {
          setError(
            removeError instanceof Error
              ? removeError.message
              : "Failed to remove course from your wishlist.",
          );
        }
        return null;
      } finally {
        if (version === sessionVersion.current) {
          requestPending.current = false;
          setLoading(false);
        }
      }
    },
    [accessToken, learnerId],
  );

  const isWishlisted = useCallback(
    (courseId: string) => items.some((item) => item.courseId === courseId),
    [items],
  );
  const canSaveCourseFromCard = useCallback(
    (courseId: string) =>
      courseCardOwnership !== null &&
      !courseCardOwnership.courseIds.has(courseId),
    [courseCardOwnership],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      canManageWishlist,
      canSaveCourseFromCard,
      items,
      loading: canManageWishlist && loading,
      error,
      successMessage,
      errorMessage: error,
      loadWishlist,
      addToWishlist: addCourse,
      removeFromWishlist: removeCourse,
      isWishlisted,
    }),
    [
      addCourse,
      canManageWishlist,
      canSaveCourseFromCard,
      error,
      isWishlisted,
      items,
      loadWishlist,
      loading,
      removeCourse,
      successMessage,
    ],
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlistContext() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used inside WishlistProvider.");
  }
  return context;
}
