"use client";

import { CalendarDays, Plus, Tag } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiError } from "@/lib/api/client";
import {
  cancelPromotion,
  getPromotionCourses,
  getPromotions,
  savePromotion,
  type Promotion,
  type PromotionCourse,
  type PromotionPage,
} from "../api/instructor-promotion-api";

const statusLabels = {
  ACTIVE: { label: "Active", variant: "success" },
  SCHEDULED: { label: "Scheduled", variant: "action" },
  ENDED: { label: "Ended", variant: "neutral" },
  CANCELLED: { label: "Cancelled", variant: "danger" },
} as const;

const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});
const currencyFormat = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "VND",
});
const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50";
const secondary =
  "inline-flex min-h-11 items-center justify-center rounded-pill border border-border bg-card px-4 text-sm font-medium hover:bg-surface-pearl disabled:opacity-50";
const surface = "rounded-2xl border border-border bg-card";
const field =
  "mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm";
type LocalDateTimeInput = { date: string; time: string };
const midnight: LocalDateTimeInput = { date: "", time: "00:00" };
const initialForm = {
  name: "",
  discount: "",
  start: midnight,
  end: midnight,
  courseIds: [] as string[],
};

function toLocalInput(iso: string) {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  const local = new Date(date.getTime() - offset).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

function dateTimeValue(input: LocalDateTimeInput) {
  return `${input.date}T${input.time}`;
}

function PromotionDateTime({
  label,
  minimumDate,
  required,
  value,
  onChange,
}: {
  label: string;
  minimumDate: string;
  required: boolean;
  value: LocalDateTimeInput;
  onChange: (value: LocalDateTimeInput) => void;
}) {
  return (
    <fieldset
      className="grid min-w-0 gap-2 min-[390px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      aria-describedby="promotion-time-help"
    >
      <legend className="text-sm font-semibold">{label}</legend>
      <label className="min-w-0 text-sm text-ink-muted">
        <span className="sr-only">{label} date</span>
        <input
          className={field}
          type="date"
          min={minimumDate}
          required={required}
          value={value.date}
          onChange={(event) => onChange({ ...value, date: event.target.value })}
        />
      </label>
      <label className="min-w-0 text-sm text-ink-muted">
        <span className="sr-only">{label} time</span>
        <input
          className={field}
          type="time"
          required={required || Boolean(value.date)}
          value={value.time}
          onChange={(event) => onChange({ ...value, time: event.target.value })}
        />
      </label>
    </fieldset>
  );
}

function PromotionCoursePicker({
  courses,
  unavailable,
  selected,
  discount,
  disabled,
  onChange,
}: {
  courses: PromotionCourse[];
  unavailable: PromotionCourse[];
  selected: string[];
  discount: number | null;
  disabled: boolean;
  onChange: (selection: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const visibleCourses = courses.filter((course) =>
    course.title.toLocaleLowerCase().includes(query),
  );

  return (
    <fieldset
      disabled={disabled}
      className="min-w-0 rounded-xl border border-border p-4"
    >
      <legend className="px-2 text-sm font-semibold">Courses</legend>
      <p className="text-sm text-ink-muted" role="status">
        {selected.length} selected
      </p>
      {unavailable.length > 0 && (
        <div className="mt-3 grid gap-2 text-sm text-danger">
          <p>Remove courses that are no longer eligible.</p>
          {unavailable.map((course) => (
            <div
              key={course.id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span className="min-w-0 break-words">{course.title}</span>
              <button
                type="button"
                className={secondary}
                onClick={() =>
                  onChange(selected.filter((id) => id !== course.id))
                }
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
      {courses.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">
          Publish a paid course to add it to a promotion.
        </p>
      ) : (
        <>
          <label className="mt-3 block text-sm font-medium">
            Find courses
            <input
              className={field}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {visibleCourses.length === 0 && (
            <p className="mt-3 text-sm text-ink-muted">No matching courses.</p>
          )}
          <ul className="mt-3 max-h-64 divide-y divide-border overflow-y-auto">
            {visibleCourses.map((course) => {
              const checked = selected.includes(course.id);
              const price = course.price;
              const sale =
                discount !== null && price !== null
                  ? Math.max(1, Math.floor((price * (100 - discount)) / 100))
                  : null;
              return (
                <li key={course.id}>
                  <label className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-primary"
                      checked={checked}
                      disabled={!checked && selected.length >= 100}
                      onChange={() =>
                        onChange(
                          checked
                            ? selected.filter((id) => id !== course.id)
                            : [...selected, course.id],
                        )
                      }
                    />
                    <span className="min-w-0 flex-1 break-words font-medium">
                      {course.title}
                    </span>
                    {price !== null && (
                      <span className="inline-flex flex-wrap items-center gap-2 text-ink-muted tabular-nums">
                        {sale === null ? (
                          currencyFormat.format(price)
                        ) : (
                          <>
                            <del>
                              <span className="sr-only">Original price </span>
                              {currencyFormat.format(price)}
                            </del>
                            <strong className="text-primary">
                              <span className="sr-only">Sale price </span>
                              {currencyFormat.format(sale)}
                            </strong>
                          </>
                        )}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </fieldset>
  );
}

export function InstructorPromotions() {
  const { accessToken } = useAuth();
  const [courseResult, setCourseResult] = useState<{
    token: string;
    revision: number;
    courses?: PromotionCourse[];
  }>();
  const [courseRevision, setCourseRevision] = useState(0);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    page: number;
    revision: number;
    token: string;
    data?: PromotionPage;
    error?: string;
  }>();
  const [editor, setEditor] = useState<{ promotion?: Promotion } | null>(null);
  const [form, setForm] = useState(initialForm);
  const [confirming, setConfirming] = useState<Promotion | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const editorInput = useRef<HTMLInputElement>(null);
  const confirmationHeading = useRef<HTMLHeadingElement>(null);
  const scheduleHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!accessToken) return;
    const request = new AbortController();
    getPromotionCourses(accessToken, request.signal)
      .then((courses) => {
        if (!request.signal.aborted)
          setCourseResult({
            token: accessToken,
            revision: courseRevision,
            courses,
          });
      })
      .catch(() => {
        if (!request.signal.aborted)
          setCourseResult({ token: accessToken, revision: courseRevision });
      });
    return () => request.abort();
  }, [accessToken, courseRevision]);

  useEffect(() => {
    if (!accessToken) return;
    const request = new AbortController();
    getPromotions(page, accessToken, request.signal)
      .then((data) => {
        if (!request.signal.aborted)
          setResult({ page, revision, token: accessToken, data });
      })
      .catch((failure: unknown) => {
        if (request.signal.aborted) return;
        const error =
          failure instanceof ApiError && failure.statusCode === 403
            ? "You do not have permission to manage promotions."
            : "Could not load promotions. Please try again.";
        setResult({ page, revision, token: accessToken, error });
      });
    return () => request.abort();
  }, [accessToken, page, revision]);

  useEffect(() => {
    if (editor) editorInput.current?.focus();
  }, [editor]);

  useEffect(() => {
    if (confirming) confirmationHeading.current?.focus();
  }, [confirming]);

  const displayed =
    result?.page === page &&
    result.revision === revision &&
    result.token === accessToken
      ? result
      : undefined;
  const discount = Number(form.discount);
  const validDiscount =
    Number.isInteger(discount) && discount >= 1 && discount <= 99;
  const courseOptions =
    courseResult?.token === accessToken &&
    courseResult.revision === courseRevision
      ? courseResult
      : undefined;
  const unavailable =
    editor?.promotion?.courses.filter(
      (course) =>
        form.courseIds.includes(course.id) &&
        !courseOptions?.courses?.some(({ id }) => id === course.id),
    ) ?? [];

  function openEditor(promotion?: Promotion) {
    setConfirming(null);
    setError("");
    setNotice("");
    setForm(
      promotion
        ? {
            name: promotion.name,
            courseIds: promotion.courses.map(({ id }) => id),
            discount: String(promotion.discountPercent),
            start: toLocalInput(promotion.startsAt),
            end: toLocalInput(promotion.endsAt),
          }
        : initialForm,
    );
    setEditor({ promotion });
  }

  function closeEditor() {
    setEditor(null);
    setError("");
    scheduleHeading.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !editor || pending) return;
    if (
      !form.name.trim() ||
      !form.courseIds.length ||
      form.courseIds.length > 100 ||
      unavailable.length
    ) {
      setError(
        "Enter a promotion name and select 1 to 100 eligible courses. Remove any unavailable courses.",
      );
      return;
    }
    const startValue = dateTimeValue(form.start);
    const endValue = dateTimeValue(form.end);
    const startChanged =
      form.start.date &&
      (!editor.promotion ||
        startValue !== dateTimeValue(toLocalInput(editor.promotion.startsAt)));
    const originalEnd = editor.promotion?.endsAt;
    const start = startChanged ? new Date(startValue) : null;
    const end = new Date(
      originalEnd && endValue === dateTimeValue(toLocalInput(originalEnd))
        ? originalEnd
        : endValue,
    );
    const effectiveStart =
      start?.getTime() ??
      (editor.promotion ? Date.parse(editor.promotion.startsAt) : Date.now());

    if (
      !validDiscount ||
      !Number.isFinite(end.getTime()) ||
      end.getTime() <= effectiveStart ||
      (start &&
        (!Number.isFinite(start.getTime()) || start.getTime() <= Date.now()))
    ) {
      setError(
        "Enter a whole discount from 1 to 99 and an end time after the start. A new scheduled start must be in the future.",
      );
      return;
    }

    setPending(true);
    setError("");
    try {
      await savePromotion(
        accessToken,
        {
          name: form.name.trim(),
          courseIds: form.courseIds,
          discountPercent: discount,
          startsAt: start?.toISOString() ?? null,
          endsAt: end.toISOString(),
        },
        editor.promotion?.id,
      );
      setNotice(editor.promotion ? "Promotion updated." : "Promotion created.");
      if (!editor.promotion) setPage(0);
      closeEditor();
      setRevision((current) => current + 1);
    } catch (failure) {
      const message = failure instanceof ApiError ? failure.message : "";
      setError(
        message && message !== "Request failed."
          ? message
          : "Could not save the promotion. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function confirmCancellation() {
    if (!accessToken || !confirming || pending) return;
    setPending(true);
    setError("");
    try {
      await cancelPromotion(confirming.id, accessToken);
      setConfirming(null);
      setNotice("Promotion cancelled.");
      setRevision((current) => current + 1);
      scheduleHeading.current?.focus();
    } catch {
      setError(
        "Could not cancel the promotion. Try again or refresh the list to see its current status.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-5">
      <div
        className={`${surface} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6`}
      >
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Discount campaigns
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Schedule one discount across multiple courses. The sale price
            applies automatically at checkout.
          </p>
        </div>
        <button
          type="button"
          className={primary}
          onClick={() => openEditor()}
          disabled={Boolean(editor || confirming || !displayed?.data)}
        >
          <Plus className="size-4" aria-hidden="true" /> Create promotion
        </button>
      </div>

      <p
        role="status"
        className={
          notice
            ? "rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-green-800"
            : "sr-only"
        }
      >
        {notice}
      </p>

      {editor && (
        <form
          className={`${surface} grid gap-4 p-5 sm:p-6`}
          aria-labelledby="promotion-editor"
          onSubmit={submit}
        >
          <h3 id="promotion-editor" className="text-lg font-semibold">
            {editor.promotion ? "Edit promotion" : "Create promotion"}
          </h3>
          <fieldset
            disabled={pending}
            className="grid min-w-0 gap-4 lg:grid-cols-2"
          >
            <label className="min-w-0 text-sm font-medium">
              Promotion name
              <input
                ref={editorInput}
                className={`${field} scroll-mt-24`}
                required
                maxLength={120}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </label>
            <label className="min-w-0 text-sm font-medium">
              Discount (%)
              <input
                className={`${field} max-w-40 scroll-mt-24`}
                type="number"
                min="1"
                max="99"
                step="1"
                required
                value={form.discount}
                onChange={(event) =>
                  setForm({ ...form, discount: event.target.value })
                }
              />
            </label>
            <PromotionDateTime
              label="Starts at"
              minimumDate={toLocalInput(new Date().toISOString()).date}
              required={Boolean(editor.promotion)}
              value={form.start}
              onChange={(start) =>
                setForm((current) => ({ ...current, start }))
              }
            />
            <PromotionDateTime
              label="Ends at"
              minimumDate={
                form.start.date || toLocalInput(new Date().toISOString()).date
              }
              required
              value={form.end}
              onChange={(end) => setForm((current) => ({ ...current, end }))}
            />
          </fieldset>
          <p id="promotion-time-help" className="text-sm text-ink-muted">
            Times use your local time zone.
            {!editor.promotion &&
              " Leave the start date blank to start immediately."}
          </p>
          {!courseOptions ? (
            <p role="status" className="text-sm text-ink-muted">
              Loading eligible courses…
            </p>
          ) : courseOptions.courses ? (
            <PromotionCoursePicker
              courses={courseOptions.courses}
              unavailable={unavailable}
              selected={form.courseIds}
              discount={validDiscount ? discount : null}
              disabled={pending}
              onChange={(courseIds) =>
                setForm((current) => ({ ...current, courseIds }))
              }
            />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p role="alert" className="text-sm text-danger">
                Could not load eligible courses.
              </p>
              <button
                type="button"
                className={secondary}
                onClick={() => setCourseRevision((current) => current + 1)}
              >
                Retry loading courses
              </button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              className={primary}
              disabled={pending || !courseOptions?.courses}
              type="submit"
            >
              {pending
                ? "Saving…"
                : editor.promotion
                  ? "Save changes"
                  : "Create promotion"}
            </button>
            <button
              className={secondary}
              disabled={pending}
              type="button"
              onClick={closeEditor}
            >
              Discard
            </button>
          </div>
        </form>
      )}

      {confirming && (
        <section
          className={`${surface} grid gap-3 p-5 sm:p-6`}
          aria-labelledby="cancel-promotion-heading"
        >
          <h3
            id="cancel-promotion-heading"
            ref={confirmationHeading}
            tabIndex={-1}
            className="scroll-mt-24 text-lg font-semibold"
          >
            Cancel {confirming.name}?
          </h3>
          <p className="text-sm text-ink-muted">
            Cancelling removes the discount from checkout for future purchases.
          </p>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-11 rounded-pill bg-danger px-4 text-sm font-medium text-white disabled:opacity-50"
              disabled={pending}
              onClick={confirmCancellation}
            >
              {pending ? "Cancelling…" : "Cancel promotion"}
            </button>
            <button
              className={secondary}
              disabled={pending}
              type="button"
              onClick={() => {
                setConfirming(null);
                setError("");
                scheduleHeading.current?.focus();
              }}
            >
              Keep promotion
            </button>
          </div>
        </section>
      )}

      <section
        className={`${surface} min-w-0`}
        aria-labelledby="promotion-schedule"
      >
        <div className="flex items-center gap-2 px-5 py-4 sm:px-6">
          <CalendarDays className="size-5 text-primary" aria-hidden="true" />
          <h3
            id="promotion-schedule"
            ref={scheduleHeading}
            tabIndex={-1}
            className="scroll-mt-24 text-lg font-semibold"
          >
            Promotion schedule
          </h3>
        </div>
        {!displayed && (
          <p
            role="status"
            className="border-t border-border px-5 py-8 text-sm text-ink-muted sm:px-6"
          >
            Loading promotions…
          </p>
        )}
        {displayed?.error && (
          <div className="grid justify-items-start gap-3 border-t border-border px-5 py-6 sm:px-6">
            <p role="alert" className="text-sm text-danger">
              {displayed.error}
            </p>
            <button
              className={secondary}
              type="button"
              onClick={() => setRevision((current) => current + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {displayed?.data && (
          <>
            {displayed.data.items.length === 0 ? (
              <div className="grid justify-items-center gap-2 border-t border-border px-5 py-10 text-center">
                <Tag className="size-6 text-primary" aria-hidden="true" />
                <p className="font-medium">No promotions yet</p>
                <p className="text-sm text-ink-muted">
                  Create a promotion to put your courses on sale.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border border-t border-border">
                {displayed.data.items.map((promotion) => {
                  const { label, variant } = statusLabels[promotion.status];
                  return (
                    <li
                      key={promotion.id}
                      className="grid gap-3 px-5 py-4 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_10rem] lg:items-start"
                    >
                      <div className="min-w-0">
                        <h4 className="break-words text-lg font-semibold">
                          {promotion.name}
                        </h4>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold tabular-nums">
                            {promotion.discountPercent}% off
                          </span>
                          <Badge variant={variant}>{label}</Badge>
                        </div>
                        {promotion.courses.length ? (
                          <details className="mt-2 text-sm text-ink-muted">
                            <summary className="w-fit cursor-pointer">
                              {promotion.courses.length}{" "}
                              {promotion.courses.length === 1
                                ? "course"
                                : "courses"}
                            </summary>
                            <ul className="mt-1 list-disc space-y-1 break-words pl-5">
                              {promotion.courses.map((course) => (
                                <li key={course.id}>{course.title}</li>
                              ))}
                            </ul>
                          </details>
                        ) : (
                          <p className="mt-2 text-sm text-ink-muted">
                            No linked courses
                          </p>
                        )}
                      </div>
                      <div className="grid gap-1 text-sm text-ink-muted">
                        <p>
                          Starts{" "}
                          <time dateTime={promotion.startsAt}>
                            {dateFormat.format(new Date(promotion.startsAt))}
                          </time>
                        </p>
                        <p>
                          Ends{" "}
                          <time dateTime={promotion.endsAt}>
                            {dateFormat.format(new Date(promotion.endsAt))}
                          </time>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 lg:justify-end">
                        {promotion.status === "SCHEDULED" && (
                          <button
                            type="button"
                            className={secondary}
                            disabled={Boolean(editor || confirming)}
                            onClick={() => openEditor(promotion)}
                          >
                            Edit
                          </button>
                        )}
                        {(promotion.status === "SCHEDULED" ||
                          promotion.status === "ACTIVE") && (
                          <button
                            type="button"
                            className={secondary}
                            disabled={Boolean(editor || confirming)}
                            onClick={() => {
                              setConfirming(promotion);
                              setError("");
                              setNotice("");
                            }}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {(page > 0 || displayed.data.hasNext) && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 sm:px-6">
                <button
                  type="button"
                  className={secondary}
                  disabled={page === 0 || pending}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <span className="text-sm text-ink-muted">Page {page + 1}</span>
                <button
                  type="button"
                  className={secondary}
                  disabled={!displayed.data.hasNext || pending}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
