"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { SkillDifficultyBadge } from "@/components/shared/skill-difficulty-badge";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, X } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/use-auth";

import {
  createInstructorSkill,
  getInstructorCourseSkills,
} from "../api/instructor-skill-api";
import { InstructorModal } from "./instructor-modal";
import { useInstructorSkillSuggestions } from "../hooks/use-instructor-skill-suggestions";
import type { Skill, SuggestSkillResult } from "../types/instructor-skill";

type Tab = "browse" | "create";

type AssignSkillToLessonDialogProps = {
  courseId: string;
  lessonTitle: string;
  assignedSkills: Skill[];
  onClose: () => void;
  onAssign: (skill: Skill) => Promise<void>;
  onRemove: (skill: Skill) => Promise<void>;
  onCreate?: (skill: Skill) => void;
  /** Optional: all course skills to avoid stale data. If not provided, will fetch internally. */
  allCourseSkills?: Skill[];
  /** Optional: callback to trigger refetch of course skills when needed */
  onRefreshCourseSkills?: () => void;
};

const MIN_CANONICAL_NAME_LENGTH = 3;
const skillRow =
  "grid min-w-0 grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 py-2";
const skillSecondaryButton =
  "inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60";

const difficultyOptions: { value: Skill["difficulty"]; label: string }[] = [
  { value: "EASY", label: "Easy" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HARD", label: "Hard" },
];

type SkillCreateForm = {
  canonicalName: string;
  description: string;
  difficulty: Skill["difficulty"];
  aliases: string;
};

function toSkill(result: SuggestSkillResult): Skill {
  return {
    id: result.id,
    canonicalName: result.canonicalName,
    description: result.description,
    aliases: result.aliases,
    parentId: null,
    level: 0,
    difficulty: "MEDIUM",
    isActive: true,
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
  };
}

export function AssignSkillToLessonDialog({
  courseId,
  lessonTitle,
  assignedSkills,
  onClose,
  onAssign,
  onRemove,
  onCreate,
  allCourseSkills: allCourseSkillsProp,
  onRefreshCourseSkills,
}: AssignSkillToLessonDialogProps) {
  const { accessToken, status } = useAuth();
  const [tab, setTab] = useState<Tab>("browse");
  const [searchQuery, setSearchQuery] = useState("");
  const [allCourseSkills, setAllCourseSkills] = useState<Skill[]>([]);
  const { suggestions, suggestionsLoading, suggestionsError } =
    useInstructorSkillSuggestions(
      courseId,
      tab === "browse" ? searchQuery : "",
    );
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");
  const [skillActionError, setSkillActionError] = useState("");
  const [updatingSkillId, setUpdatingSkillId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState<SkillCreateForm>({
    canonicalName: "",
    description: "",
    difficulty: "MEDIUM",
    aliases: "",
  });
  const [skillsLoading, setSkillsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Use passed allCourseSkills if provided, otherwise use internal state
  const effectiveAllCourseSkills = allCourseSkillsProp ?? allCourseSkills;

  const assignedSkillIds = useMemo(
    () => new Set(assignedSkills.map((skill) => skill.id)),
    [assignedSkills],
  );

  const availableSkills = useMemo(() => {
    return effectiveAllCourseSkills.filter(
      (skill) => !assignedSkillIds.has(skill.id),
    );
  }, [effectiveAllCourseSkills, assignedSkillIds]);

  // Fetch all course skills on mount (only if not provided by parent)
  useEffect(() => {
    if (allCourseSkillsProp) return; // Parent provides skills, no need to fetch
    if (!accessToken || status !== "authenticated") return;

    async function loadSkills() {
      setSkillsLoading(true);
      try {
        const skills = await getInstructorCourseSkills(courseId, accessToken!);
        setAllCourseSkills(skills);
      } catch {
        // Ignore error, will still work with search
      } finally {
        setSkillsLoading(false);
      }
    }

    loadSkills();
  }, [accessToken, status, courseId, allCourseSkillsProp]);

  // Trigger refresh when parent requests it
  useEffect(() => {
    if (!onRefreshCourseSkills) return;
    // We don't call it directly here - parent will call it via ref or we expose a function
    // This effect is just for cleanup if needed
  }, [onRefreshCourseSkills]);

  const handleAssign = useCallback(
    async (skill: Skill) => {
      if (assignedSkillIds.has(skill.id) || updatingSkillId) return;
      setUpdatingSkillId(skill.id);
      setSkillActionError("");
      try {
        await onAssign(skill);
        setSearchQuery("");
        inputRef.current?.focus();
      } catch (error) {
        setSkillActionError(
          error instanceof Error ? error.message : "Failed to assign skill.",
        );
      } finally {
        setUpdatingSkillId(null);
      }
    },
    [assignedSkillIds, onAssign, updatingSkillId],
  );

  const handleRemove = useCallback(
    async (skill: Skill) => {
      if (updatingSkillId) return;
      setUpdatingSkillId(skill.id);
      setSkillActionError("");
      try {
        await onRemove(skill);
      } catch (error) {
        setSkillActionError(
          error instanceof Error ? error.message : "Failed to remove skill.",
        );
      } finally {
        setUpdatingSkillId(null);
      }
    },
    [onRemove, updatingSkillId],
  );

  const handleCreateAndAssign = useCallback(async () => {
    if (!accessToken || status !== "authenticated") return;

    const { canonicalName, description, difficulty, aliases } = createForm;

    if (
      !canonicalName ||
      canonicalName.trim().length < MIN_CANONICAL_NAME_LENGTH
    ) {
      setCreateError(
        `Skill name must be at least ${MIN_CANONICAL_NAME_LENGTH} characters.`,
      );
      return;
    }

    setCreateLoading(true);
    setCreateError("");

    try {
      const skill = await createInstructorSkill(
        {
          courseId,
          canonicalName: canonicalName.trim(),
          description: description.trim() || null,
          aliases: aliases
            .split(",")
            .map((alias) => alias.trim())
            .filter((alias) => alias.length > 0),
          difficulty,
        },
        accessToken,
      );

      onCreate?.(skill);
      if (!allCourseSkillsProp) {
        setAllCourseSkills((current) =>
          current.some((existing) => existing.id === skill.id)
            ? current
            : [...current, skill],
        );
      }
      await onAssign(skill);
      setCreateForm({
        canonicalName: "",
        description: "",
        difficulty: "MEDIUM",
        aliases: "",
      });
      setTab("browse");
    } catch (error) {
      setCreateError(
        error instanceof Error
          ? error.message
          : "Failed to create or assign skill.",
      );
    } finally {
      setCreateLoading(false);
    }
  }, [
    accessToken,
    status,
    courseId,
    createForm,
    onAssign,
    onCreate,
    allCourseSkillsProp,
  ]);

  const isCreateValid =
    createForm.canonicalName.trim().length >= MIN_CANONICAL_NAME_LENGTH;

  const tabClasses = (active: Tab) =>
    `relative inline-flex min-h-11 items-center justify-center px-1 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
      tab === active
        ? "text-primary after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
        : "text-muted-foreground hover:text-primary"
    }`;

  const navigation = (
    <div
      className="flex gap-4"
      role="tablist"
      aria-label="Skill management tabs"
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
          return;
        event.preventDefault();
        const next =
          event.key === "Home"
            ? "browse"
            : event.key === "End"
              ? "create"
              : tab === "browse"
                ? "create"
                : "browse";
        setTab(next);
        event.currentTarget
          .querySelector<HTMLButtonElement>(`#lesson-skill-tab-${next}`)
          ?.focus();
      }}
    >
      <button
        role="tab"
        aria-selected={tab === "browse"}
        id="lesson-skill-tab-browse"
        aria-controls="lesson-skill-tabpanel"
        tabIndex={tab === "browse" ? 0 : -1}
        className={tabClasses("browse")}
        onClick={() => setTab("browse")}
        type="button"
      >
        Browse
      </button>
      <button
        role="tab"
        aria-selected={tab === "create"}
        id="lesson-skill-tab-create"
        aria-controls="lesson-skill-tabpanel"
        tabIndex={tab === "create" ? 0 : -1}
        className={tabClasses("create")}
        onClick={() => setTab("create")}
        type="button"
      >
        Create
      </button>
    </div>
  );

  return (
    <InstructorModal
      onClose={onClose}
      open
      title="Manage skills"
      fixedLayout={{
        subtitle: <>Lesson: {lessonTitle}</>,
        navigation,
        footer: (
          <>
            <button
              className={skillSecondaryButton}
              onClick={onClose}
              type="button"
            >
              Close
            </button>
            {tab === "create" && (
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!isCreateValid || createLoading}
                onClick={handleCreateAndAssign}
                type="button"
              >
                {createLoading ? "Creating..." : "Create & assign"}
              </button>
            )}
          </>
        ),
      }}
    >
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-3">
        <div
          className="min-h-0 overflow-y-auto overscroll-contain p-1"
          key={tab}
        >
          {skillActionError ? (
            <div
              className="rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger"
              role="alert"
            >
              {skillActionError}
            </div>
          ) : null}

          <div
            id="lesson-skill-tabpanel"
            role="tabpanel"
            aria-labelledby={`lesson-skill-tab-${tab}`}
          >
            {tab === "browse" && (
              <BrowseSkillsTab
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                suggestions={suggestions}
                availableSkills={availableSkills}
                allCourseSkills={effectiveAllCourseSkills}
                suggestionsLoading={suggestionsLoading}
                suggestionsError={suggestionsError}
                skillsLoading={skillsLoading}
                assignedSkillIds={assignedSkillIds}
                onAssign={handleAssign}
                updatingSkillId={updatingSkillId}
                inputRef={inputRef}
              />
            )}

            {tab === "create" && (
              <CreateSkillTab
                createForm={createForm}
                setCreateForm={(patch) =>
                  setCreateForm((prev) => ({ ...prev, ...patch }))
                }
                createError={createError}
                difficultyOptions={difficultyOptions}
              />
            )}
          </div>
        </div>
        <section
          className="grid gap-2 border-t border-border pt-3"
          aria-label="Assigned skills"
        >
          <h3 className="font-semibold">
            Assigned skills{" "}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              {assignedSkills.length} total
            </span>
          </h3>
          <AssignedSkillsTab
            assignedSkills={assignedSkills}
            onRemove={handleRemove}
            updatingSkillId={updatingSkillId}
          />
        </section>
      </div>
    </InstructorModal>
  );
}

/**
 * Tab 1: Assigned Skills - Shows skills currently attached to the lesson
 */
type AssignedSkillsTabProps = {
  assignedSkills: Skill[];
  onRemove: (skill: Skill) => Promise<void>;
  updatingSkillId: string | null;
};

function AssignedSkillsTab({
  assignedSkills,
  onRemove,
  updatingSkillId,
}: AssignedSkillsTabProps) {
  if (assignedSkills.length === 0) {
    return (
      <p className="py-2 text-sm text-muted-foreground">
        No skills assigned yet.
      </p>
    );
  }

  return (
    <div className="max-h-[min(14rem,24dvh)] overflow-y-auto overscroll-contain p-1">
      <div className="divide-y divide-border/60">
        {assignedSkills.map((skill) => (
          <div key={skill.id} className={skillRow}>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                  {skill.canonicalName}
                </p>
                <SkillDifficultyBadge difficulty={skill.difficulty} />
              </div>
              {skill.description && (
                <p className="truncate text-sm text-muted-foreground max-w-[350px]">
                  {skill.description}
                </p>
              )}
            </div>
            <div className="justify-self-end">
              <button
                className="inline-flex items-center gap-1.5 min-h-11 rounded-full border border-danger/40 bg-card text-danger px-3 text-sm font-semibold transition-colors hover:bg-danger/10"
                disabled={updatingSkillId !== null}
                onClick={() => void onRemove(skill)}
                type="button"
                aria-label={`Remove ${skill.canonicalName}`}
              >
                <X className="size-4" />
                <span>
                  {updatingSkillId === skill.id ? "Removing..." : "Remove"}
                </span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Tab 2: Browse Skills - Search and browse available skills
 */
type BrowseSkillsTabProps = {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  suggestions: SuggestSkillResult[];
  availableSkills: Skill[];
  allCourseSkills: Skill[];
  suggestionsLoading: boolean;
  suggestionsError: string;
  skillsLoading: boolean;
  assignedSkillIds: Set<string>;
  onAssign: (skill: Skill) => Promise<void>;
  updatingSkillId: string | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
};

function BrowseSkillsTab({
  searchQuery,
  setSearchQuery,
  suggestions,
  availableSkills,
  allCourseSkills,
  suggestionsLoading,
  suggestionsError,
  skillsLoading,
  assignedSkillIds,
  onAssign,
  updatingSkillId,
  inputRef,
}: BrowseSkillsTabProps) {
  const filteredSkills = useMemo(() => {
    if (!searchQuery.trim()) {
      return availableSkills.map((skill) => ({
        skill,
        source: "course" as const,
      }));
    }

    const skillsById = new Map(
      allCourseSkills.map((skill) => [skill.id, skill]),
    );
    return suggestions
      .filter(({ id }) => !assignedSkillIds.has(id))
      .map((suggestion) => ({
        skill: skillsById.get(suggestion.id) ?? toSkill(suggestion),
        source: "suggestion" as const,
      }));
  }, [
    allCourseSkills,
    assignedSkillIds,
    availableSkills,
    searchQuery,
    suggestions,
  ]);

  return (
    <div className="grid gap-3">
      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          aria-label="Search skills"
          className="min-h-11 w-full rounded-md border border-border bg-background px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-focus/20 pl-10"
          maxLength={100}
          placeholder="Search skills (e.g. JavaScript, React)..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
        />
        {(suggestionsLoading || skillsLoading) && (
          <p className="mt-1 text-xs text-primary">
            {suggestionsLoading ? "Searching skills..." : "Loading skills..."}
          </p>
        )}
      </div>

      {suggestionsError ? (
        <div className="rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger">
          {suggestionsError}
        </div>
      ) : null}

      {/* Empty States */}
      {filteredSkills.length === 0 &&
      searchQuery.trim().length > 0 &&
      !suggestionsLoading &&
      !skillsLoading &&
      !suggestionsError ? (
        <div className="rounded-md border border-border bg-card p-6 text-center">
          <Search className="mx-auto size-12 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">
            No skills found matching &quot;{searchQuery}&quot;.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Try another search or create a new skill.
          </p>
        </div>
      ) : null}

      {filteredSkills.length === 0 &&
      searchQuery.trim().length === 0 &&
      !skillsLoading ? (
        <div className="rounded-md border border-border bg-surface-pearl p-8 text-center">
          <Search className="mx-auto size-12 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">
            No skills available. Create your first skill in the
            &quot;Create&quot; tab.
          </p>
        </div>
      ) : null}

      {/* Skills List */}
      {filteredSkills.length > 0 ? (
        <div>
          <div className="divide-y divide-border/60">
            {filteredSkills.map(({ skill, source }) => {
              const isSuggestion = source === "suggestion";

              return (
                <div key={skill.id} className={skillRow}>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                        {skill.canonicalName}
                      </p>
                      <SkillDifficultyBadge difficulty={skill.difficulty} />
                      {isSuggestion && (
                        <Badge variant="neutral" className="text-xs">
                          Suggested
                        </Badge>
                      )}
                    </div>
                    {skill.description && (
                      <p className="truncate text-sm text-muted-foreground max-w-[350px]">
                        {skill.description}
                      </p>
                    )}
                  </div>
                  <div className="justify-self-end">
                    <button
                      className={skillSecondaryButton}
                      disabled={updatingSkillId !== null}
                      onClick={() => void onAssign(skill)}
                      type="button"
                      aria-label={`Add ${skill.canonicalName}`}
                    >
                      <Plus className="size-4" />
                      <span>
                        {updatingSkillId === skill.id ? "Adding..." : "Add"}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Tab 3: Create New Skill - Form to create a new skill
 */
type CreateSkillTabProps = {
  createForm: SkillCreateForm;
  setCreateForm: (patch: Partial<SkillCreateForm>) => void;
  createError: string;
  difficultyOptions: { value: Skill["difficulty"]; label: string }[];
};

function CreateSkillTab({
  createForm,
  setCreateForm,
  createError,
  difficultyOptions,
}: CreateSkillTabProps) {
  const { canonicalName, description, difficulty, aliases } = createForm;

  const fieldClasses =
    "min-h-11 w-full rounded-md border border-border bg-background px-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-focus/20";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {createError ? (
        <div className="rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger sm:col-span-2">
          {createError}
        </div>
      ) : null}

      <div className="sm:col-span-2">
        <label
          className="mb-1 block text-sm font-semibold"
          htmlFor="assign-skill-name"
        >
          Skill name
        </label>
        <input
          className={fieldClasses}
          id="assign-skill-name"
          maxLength={50}
          minLength={3}
          placeholder="e.g. JavaScript fundamentals"
          required
          value={canonicalName}
          onChange={(event) =>
            setCreateForm({ canonicalName: event.target.value })
          }
        />
        <p className="mt-1 text-xs text-muted-foreground">
          3 to 50 characters. Must be unique within the course.
        </p>
      </div>

      <div className="sm:col-span-2">
        <label
          className="mb-1 block text-sm font-semibold"
          htmlFor="assign-skill-description"
        >
          Description (optional)
        </label>
        <textarea
          className={`${fieldClasses} min-h-[80px]`}
          id="assign-skill-description"
          maxLength={700}
          placeholder="What does this skill cover?"
          rows={2}
          value={description}
          onChange={(event) =>
            setCreateForm({ description: event.target.value })
          }
        />
      </div>

      <div>
        <label
          className="mb-1 block text-sm font-semibold"
          htmlFor="assign-skill-difficulty"
        >
          Difficulty
        </label>
        <select
          className={fieldClasses}
          id="assign-skill-difficulty"
          value={difficulty}
          onChange={(event) =>
            setCreateForm({
              difficulty: event.target.value as Skill["difficulty"],
            })
          }
        >
          {difficultyOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          className="mb-1 block text-sm font-semibold"
          htmlFor="assign-skill-aliases"
        >
          Aliases (optional)
        </label>
        <input
          className={fieldClasses}
          id="assign-skill-aliases"
          placeholder="js, react, frontend"
          value={aliases}
          onChange={(event) => setCreateForm({ aliases: event.target.value })}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Comma-separated alternative names for this skill.
        </p>
      </div>
    </div>
  );
}
