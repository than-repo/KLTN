"use client";

import { GripVertical } from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import {
  getInstructorCourse,
  getInstructorCourseSections,
  reorderInstructorCourseSections,
} from "../../api/instructor-course-api";
import type { Section } from "../../types/instructor-course";
import { isCourseEditable } from "../../utils/course-status";
import { getErrorMessage } from "../../utils/instructor-format";

export function ReorderSections({ courseId }: { courseId: string }) {
  const { accessToken } = useAuth();
  const [sections, setSections] = useState<Section[]>([]);
  const [savedOrder, setSavedOrder] = useState("");
  const [editable, setEditable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dragStart = useRef<Section[] | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const previousOffsets = useRef(new Map<string, number>());
  const changed = sections.map(({ id }) => id).join(",") !== savedOrder;

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    Promise.all([
      getInstructorCourse(courseId, accessToken),
      loadSectionsForReorder(courseId, accessToken),
    ])
      .then(([course, items]) => {
        if (!active) return;
        setEditable(isCourseEditable(course.status));
        const ordered = [...items].sort(
          (a, b) => a.sectionIndex - b.sectionIndex,
        );
        setSections(ordered);
        setSavedOrder(ordered.map(({ id }) => id).join(","));
      })
      .catch((cause) => {
        if (active)
          setError(getErrorMessage(cause, "Could not load sections."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, courseId]);

  useLayoutEffect(() => {
    if (!list.current || !previousOffsets.current.size) return;
    const offsets = previousOffsets.current;
    previousOffsets.current = new Map();
    for (const row of list.current.querySelectorAll<HTMLLIElement>(
      "li[data-section-id]",
    )) {
      const oldTop = offsets.get(row.dataset.sectionId ?? "");
      if (oldTop === undefined || oldTop === row.offsetTop) continue;
      row.getAnimations().forEach((animation) => animation.cancel());
      row.animate(
        [
          { transform: `translateY(${oldTop - row.offsetTop}px)` },
          { transform: "translateY(0)" },
        ],
        { duration: 150, easing: "ease-out" },
      );
    }
  }, [sections]);

  function move(id: string, target: number) {
    const source = sections.findIndex((section) => section.id === id);
    if (
      target < 0 ||
      target >= sections.length ||
      source === -1 ||
      source === target
    )
      return;
    if (
      list.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      previousOffsets.current = new Map(
        Array.from(
          list.current.querySelectorAll<HTMLLIElement>("li[data-section-id]"),
          (row) => [row.dataset.sectionId ?? "", row.offsetTop],
        ),
      );
    }
    const next = [...sections];
    const [section] = next.splice(source, 1);
    next.splice(target, 0, section);
    setSections(next);
    setNotice(
      `${section.title}, position ${target + 1} of ${sections.length}.`,
    );
  }

  function drag(event: PointerEvent<HTMLOListElement>, id: string) {
    if (!dragStart.current) return;
    const edge = 100;
    if (event.clientY < edge) window.scrollBy(0, -16);
    if (event.clientY > window.innerHeight - edge) window.scrollBy(0, 16);

    if (!list.current) return;
    const cursor = event.clientY - list.current.getBoundingClientRect().top;
    const rows = Array.from(
      list.current.querySelectorAll<HTMLLIElement>("li[data-section-id]"),
    );
    const current = sections.findIndex((section) => section.id === id);
    const target = rows.findIndex(
      (row) =>
        cursor >= row.offsetTop && cursor <= row.offsetTop + row.offsetHeight,
    );
    if (target === -1 || target === current) return;
    const middle = rows[target].offsetTop + rows[target].offsetHeight / 2;
    if (
      (target > current && cursor >= middle) ||
      (target < current && cursor <= middle)
    )
      move(id, target);
  }

  async function save() {
    if (!accessToken || !editable || !changed || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const ids = sections.map(({ id }) => id);
      await reorderInstructorCourseSections(courseId, ids, accessToken);
      setSavedOrder(ids.join(","));
      setNotice("Section order saved.");
    } catch (cause) {
      setError(getErrorMessage(cause, "Could not save section order."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground" id="reorder-help">
        Drag the handles to change the order, or focus a handle and press the Up
        or Down arrow key.
      </p>
      {loading ? <p role="status">Loading sections…</p> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && !editable ? (
        <p className="text-sm text-muted-foreground">
          This course is locked for editing.
        </p>
      ) : null}
      {!loading && !error && !sections.length ? (
        <p className="text-sm text-muted-foreground">No sections to reorder.</p>
      ) : null}
      <ol
        className="relative grid max-w-2xl gap-2"
        ref={list}
        onPointerMove={(event) => {
          if (
            draggedId &&
            event.currentTarget.hasPointerCapture(event.pointerId)
          )
            drag(event, draggedId);
        }}
        onPointerCancel={() => {
          if (dragStart.current) setSections(dragStart.current);
          dragStart.current = null;
          setDraggedId(null);
        }}
        onLostPointerCapture={() => {
          dragStart.current = null;
          setDraggedId(null);
        }}
      >
        {sections.map((section, index) => (
          <li
            key={section.id}
            data-section-id={section.id}
            className={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-1 transition-colors motion-reduce:transition-none ${draggedId === section.id ? "border-primary bg-muted" : "border-border bg-card"}`}
          >
            <button
              aria-describedby="reorder-help"
              aria-label={`Move ${section.title}, position ${index + 1} of ${sections.length}`}
              className="grid size-11 shrink-0 touch-none cursor-grab place-items-center rounded-md text-primary hover:bg-muted active:cursor-grabbing disabled:cursor-default"
              disabled={!editable || saving || sections.length < 2}
              onKeyDown={(event) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                  return;
                event.preventDefault();
                move(section.id, index + (event.key === "ArrowUp" ? -1 : 1));
              }}
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return;
                list.current?.setPointerCapture(event.pointerId);
                event.currentTarget.focus({ preventScroll: true });
                dragStart.current = sections;
                setDraggedId(section.id);
              }}
              type="button"
            >
              <GripVertical aria-hidden="true" className="size-5" />
            </button>
            <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
              {section.title}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-primary" role="status">
        {notice}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold"
          href={`/instructor/courses/${courseId}/curriculum`}
        >
          Back to curriculum
        </Link>
        <button
          className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          disabled={!editable || !changed || saving}
          onClick={save}
          type="button"
        >
          {saving ? "Saving…" : "Save order"}
        </button>
      </div>
    </div>
  );
}

async function loadSectionsForReorder(courseId: string, accessToken: string) {
  const limit = 100;
  const ordered: Section[] = [];
  const seen = new Set<string>();

  for (let page = 1; ; page += 1) {
    const batch = await getInstructorCourseSections(
      courseId,
      { limit, page, sortField: "sectionIndex", sortDirection: "asc" },
      accessToken,
    );
    for (const section of batch) {
      if (seen.has(section.id))
        throw new Error(
          "The section list changed. Reload it before reordering.",
        );
      seen.add(section.id);
      ordered.push(section);
    }
    if (batch.length < limit) return ordered;
  }
}
