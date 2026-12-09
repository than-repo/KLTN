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
  const sessionVersion = useRef(0);
  const requestPending = useRef(false);
  const listLoaded = useRef(false);
  const canManageWishlist = learnerId !== null;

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
      pathname === "/" ||
      pathname === "/courses" ||
      pathname === "/wishlist" ||
      /^\/courses\/[^/]+$/.test(pathname);

    if (!canManageWishlist || !needsWishlist || listLoaded.current) {
      return;
    }

    const timer = window.setTimeout(() => void loadWishlist(), 0);
    return () => window.clearTimeout(timer);
  }, [canManageWishlist, loadWishlist, pathname]);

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

  const value = useMemo<WishlistContextValue>(
    () => ({
      canManageWishlist,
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
