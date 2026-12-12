"use client";

import {
  useCallback,
  useRef,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import { SkillDifficultyBadge } from "@/components/shared/skill-difficulty-badge";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { Plus, Search } from "lucide-react";
import { Toast } from "@/components/ui/toast";

import {
  createInstructorSkill,
  deleteInstructorSkill,
  getInstructorCourseSkills,
  updateInstructorSkill,
} from "../api/instructor-skill-api";
import { useInstructorSkillSuggestions } from "../hooks/use-instructor-skill-suggestions";
import type { Difficulty, Skill } from "../types/instructor-skill";
import { InstructorModal } from "./instructor-modal";

const fieldClasses =
  "min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";

const difficultyOptions: { value: Difficulty; label: string }[] = [
  { value: "EASY", label: "Easy" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HARD", label: "Hard" },
];

type SkillCreateForm = {
  canonicalName: string;
  description: string;
  difficulty: Difficulty;
  aliases: string;
};

export function InstructorCourseSkillsPage({ courseId }: { courseId: string }) {
  const { accessToken, status } = useAuth();

  const skillRequestVersion = useRef(0);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createForm, setCreateForm] = useState<SkillCreateForm>({
    canonicalName: "",
    description: "",
    difficulty: "MEDIUM",
    aliases: "",
  });

  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");
  const [editForm, setEditForm] = useState<SkillCreateForm>({
    canonicalName: "",
    description: "",
    difficulty: "MEDIUM",
    aliases: "",
  });

  const [deletingSkill, setDeletingSkill] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { suggestions, suggestionsLoading, suggestionsError } =
    useInstructorSkillSuggestions(courseId, searchQuery);
  const filteredSkills = useMemo(() => {
    if (!searchQuery.trim()) return skills;
    const skillsById = new Map(skills.map((skill) => [skill.id, skill]));
    return suggestions.flatMap(({ id }) => {
      const skill = skillsById.get(id);
      return skill ? [skill] : [];
    });
  }, [skills, searchQuery, suggestions]);

  const showSuccess = (message: string) => {
    setError("");
    setSuccessMessage(message);
  };

  const showError = useCallback((message: string) => {
    setSuccessMessage("");
    setError(message);
  }, []);

  const fetchSkills = useCallback(() => {
    if (!accessToken || status !== "authenticated") return Promise.resolve();
    const version = ++skillRequestVersion.current;

    return getInstructorCourseSkills(courseId, accessToken)
      .then((data) => {
        if (version === skillRequestVersion.current) setSkills(data);
      })
      .catch((loadError: unknown) => {
        if (version === skillRequestVersion.current) {
          showError(
            loadError instanceof Error
              ? loadError.message
              : "Failed to load skills.",
          );
        }
      })
      .finally(() => {
        if (version === skillRequestVersion.current) setLoading(false);
      });
  }, [accessToken, courseId, showError, status]);

  useEffect(() => {
    void fetchSkills();
    return () => {
      skillRequestVersion.current += 1;
    };
  }, [fetchSkills]);

  function refreshSkills() {
    setLoading(true);
    return fetchSkills();
  }

  async function handleCreateSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accessToken || status !== "authenticated") return;

    const { canonicalName, description, difficulty, aliases } = createForm;

    if (!canonicalName || canonicalName.trim().length < 3) {
      setCreateError("Skill name must be at least 3 characters.");
      return;
    }

    setCreateLoading(true);
    setCreateError("");

    try {
      await createInstructorSkill(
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

      setCreateForm({
        canonicalName: "",
        description: "",
        difficulty: "MEDIUM",
        aliases: "",
      });
      setCreateModalOpen(false);
      showSuccess("Skill created successfully.");
      await refreshSkills();
    } catch (createError) {
      setCreateError(
        createError instanceof Error
          ? createError.message
          : "Failed to create skill.",
      );
    } finally {
      setCreateLoading(false);
    }
  }

  async function handleUpdateSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingSkill || !accessToken || status !== "authenticated") return;

    const { canonicalName, description, difficulty, aliases } = editForm;

    if (!canonicalName || canonicalName.trim().length < 3) {
      setEditError("Skill name must be at least 3 characters.");
      return;
    }

    setEditLoading(true);
    setEditError("");

    try {
      await updateInstructorSkill(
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
        editingSkill.id,
        accessToken,
      );

      setEditingSkill(null);
      showSuccess("Skill updated successfully.");
      await refreshSkills();
    } catch (updateError) {
      setEditError(
        updateError instanceof Error
          ? updateError.message
          : "Failed to update skill.",
      );
    } finally {
      setEditLoading(false);
    }
  }

  async function handleDeleteSkill() {
    if (!deletingSkill || !accessToken || status !== "authenticated") return;

    setDeleteLoading(true);

    try {
      await deleteInstructorSkill(courseId, deletingSkill, accessToken);
      setDeletingSkill(null);
      showSuccess("Skill deleted successfully.");
      await refreshSkills();
    } catch (deleteError) {
      showError(
        deleteError instanceof Error
          ? deleteError.message
          : "Failed to delete skill.",
      );
    } finally {
      setDeleteLoading(false);
    }
  }

  function openEditModal(skill: Skill) {
    setEditingSkill(skill);
    setEditForm({
      canonicalName: skill.canonicalName,
      description: skill.description ?? "",
      difficulty: skill.difficulty,
      aliases: skill.aliases?.join(", ") ?? "",
    });
    setEditError("");
  }

  if (loading) {
    return (
      <p className="py-6 text-muted-foreground" role="status">
        Loading course skills…
      </p>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="grid min-w-0 gap-1">
            <label
              className="text-sm font-semibold"
              htmlFor="course-skill-search"
            >
              Search skills
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                className={`${fieldClasses} pl-10`}
                id="course-skill-search"
                placeholder="Name, description, or alias"
                maxLength={100}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
          </div>
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => {
              setCreateForm({
                canonicalName: "",
                description: "",
                difficulty: "MEDIUM",
                aliases: "",
              });
              setCreateError("");
              setCreateModalOpen(true);
            }}
            type="button"
          >
            <Plus aria-hidden="true" size={16} />
            Add skill
          </button>
        </div>

        <Toast
          key={successMessage ?? error ?? ""}
          error={error}
          successMessage={successMessage}
        />
      </div>
      <section aria-labelledby="course-skills-list-title" className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold" id="course-skills-list-title">
            Skill list
          </h2>
          <span
            className="text-sm text-muted-foreground tabular-nums"
            role="status"
          >
            {suggestionsLoading
              ? "Searching skills…"
              : searchQuery.trim()
                ? `${filteredSkills.length} of ${skills.length} skills`
                : `${skills.length} ${skills.length === 1 ? "skill" : "skills"}`}
          </span>
        </div>

        {suggestionsError ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {suggestionsError}
          </p>
        ) : suggestionsLoading ? null : filteredSkills.length === 0 ? (
          <div className="mt-3 rounded-xl border border-border bg-card px-5 py-8 text-center">
            {searchQuery ? (
              <>
                <p className="text-lg font-semibold">No skills found</p>
                <div className="mt-2">
                  <button
                    className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary hover:bg-muted"
                    onClick={() => setSearchQuery("")}
                    type="button"
                  >
                    Clear search
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-lg font-semibold">No skills yet</p>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  Create your first skill to start defining what learners will
                  master in this course.
                </p>
              </>
            )}
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {filteredSkills.map((skill) => (
              <li
                key={skill.id}
                className="grid min-w-0 items-start gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6"
              >
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{skill.canonicalName}</h3>
                    <SkillDifficultyBadge difficulty={skill.difficulty} />
                    {!skill.isActive ? (
                      <Badge variant="neutral">Inactive</Badge>
                    ) : null}
                  </div>
                  {skill.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {skill.description}
                    </p>
                  )}
                  {Boolean(skill.aliases?.length) && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {skill.aliases?.slice(0, 5).map((alias) => (
                        <Badge
                          key={alias}
                          variant="neutral"
                          className="text-xs"
                        >
                          {alias}
                        </Badge>
                      ))}
                      {skill.aliases && skill.aliases.length > 5 && (
                        <Badge variant="neutral" className="text-xs">
                          +{skill.aliases.length - 5} more
                        </Badge>
                      )}
                    </div>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Created: {new Date(skill.createdAt).toLocaleDateString()}
                    {skill.updatedAt && (
                      <>
                        {" "}
                        · Updated:{" "}
                        {new Date(skill.updatedAt).toLocaleDateString()}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-3 text-sm font-semibold transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    onClick={() => openEditModal(skill)}
                    type="button"
                  >
                    Edit
                  </button>
                  <button
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger/40 bg-card text-danger px-3 text-sm font-semibold transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    onClick={() => setDeletingSkill(skill.id)}
                    type="button"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <InstructorModal
        onClose={() => setCreateModalOpen(false)}
        open={createModalOpen}
        title="Create Skill"
      >
        <form className="grid gap-3" onSubmit={handleCreateSkill}>
          {createError ? (
            <div className="rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger">
              {createError}
            </div>
          ) : null}

          <div>
            <label
              className="mb-1 block text-sm font-semibold"
              htmlFor="create-skill-name"
            >
              Skill name
            </label>
            <input
              id="create-skill-name"
              className={fieldClasses}
              maxLength={50}
              minLength={3}
              placeholder="e.g. JavaScript fundamentals"
              required
              value={createForm.canonicalName}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  canonicalName: event.target.value,
                }))
              }
            />
            <p className="mt-1 text-xs text-muted-foreground">
              3 to 50 characters. Must be unique within the course.
            </p>
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-semibold"
              htmlFor="create-skill-description"
            >
              Description (optional)
            </label>
            <textarea
              id="create-skill-description"
              className={fieldClasses}
              maxLength={700}
              placeholder="What does this skill cover?"
              rows={2}
              value={createForm.description}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  description: event.target.value,
                }))
              }
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-semibold"
              htmlFor="create-skill-difficulty"
            >
              Difficulty
            </label>
            <select
              id="create-skill-difficulty"
              className={fieldClasses}
              value={createForm.difficulty}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  difficulty: event.target.value as Difficulty,
                }))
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
              htmlFor="create-skill-aliases"
            >
              Aliases (optional)
            </label>
            <input
              id="create-skill-aliases"
              className={fieldClasses}
              placeholder="js, react, frontend"
              value={createForm.aliases}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  aliases: event.target.value,
                }))
              }
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Comma-separated alternative names for this skill.
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => setCreateModalOpen(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-60 hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              disabled={
                !createForm.canonicalName.trim() ||
                createForm.canonicalName.trim().length < 3 ||
                createLoading
              }
              type="submit"
            >
              {createLoading ? "Creating..." : "Create Skill"}
            </button>
          </div>
        </form>
      </InstructorModal>

      {editingSkill && (
        <InstructorModal
          onClose={() => setEditingSkill(null)}
          open={true}
          title={`Edit "${editingSkill.canonicalName}"`}
        >
          <form className="grid gap-3" onSubmit={handleUpdateSkill}>
            {editError ? (
              <div className="rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger">
                {editError}
              </div>
            ) : null}

            <div>
              <label
                className="mb-1 block text-sm font-semibold"
                htmlFor="edit-skill-name"
              >
                Skill name
              </label>
              <input
                id="edit-skill-name"
                className={fieldClasses}
                maxLength={50}
                minLength={3}
                placeholder="e.g. JavaScript fundamentals"
                required
                value={editForm.canonicalName}
                onChange={(event) =>
                  setEditForm((prev) => ({
                    ...prev,
                    canonicalName: event.target.value,
                  }))
                }
              />
              <p className="mt-1 text-xs text-muted-foreground">
                3 to 50 characters. Must be unique within the course.
              </p>
            </div>

            <div>
              <label
                className="mb-1 block text-sm font-semibold"
                htmlFor="edit-skill-description"
              >
                Description (optional)
              </label>
              <textarea
                id="edit-skill-description"
                className={fieldClasses}
                maxLength={700}
                placeholder="What does this skill cover?"
                rows={2}
                value={editForm.description}
                onChange={(event) =>
                  setEditForm((prev) => ({
                    ...prev,
                    description: event.target.value,
                  }))
                }
              />
            </div>

            <div>
              <label
                className="mb-1 block text-sm font-semibold"
                htmlFor="edit-skill-difficulty"
              >
                Difficulty
              </label>
              <select
                id="edit-skill-difficulty"
                className={fieldClasses}
                value={editForm.difficulty}
                onChange={(event) =>
                  setEditForm((prev) => ({
                    ...prev,
                    difficulty: event.target.value as Difficulty,
                  }))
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
                htmlFor="edit-skill-aliases"
              >
                Aliases (optional)
              </label>
              <input
                id="edit-skill-aliases"
                className={fieldClasses}
                placeholder="js, react, frontend"
                value={editForm.aliases}
                onChange={(event) =>
                  setEditForm((prev) => ({
                    ...prev,
                    aliases: event.target.value,
                  }))
                }
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Comma-separated alternative names for this skill.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                onClick={() => setEditingSkill(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-60 hover:bg-primary-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                disabled={
                  !editForm.canonicalName.trim() ||
                  editForm.canonicalName.trim().length < 3 ||
                  editLoading
                }
                type="submit"
              >
                {editLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </InstructorModal>
      )}

      {deletingSkill && (
        <InstructorModal
          onClose={() => setDeletingSkill(null)}
          open={true}
          title="Delete Skill"
        >
          <p>
            Are you sure you want to delete this skill? This action cannot be
            undone. Skills attached to lessons or assessment questions cannot be
            deleted until they are detached.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              disabled={deleteLoading}
              onClick={() => setDeletingSkill(null)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-danger bg-danger px-5 text-sm font-semibold text-danger-foreground disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              disabled={deleteLoading}
              onClick={handleDeleteSkill}
              type="button"
            >
              {deleteLoading ? "Deleting..." : "Delete"}
            </button>
          </div>
        </InstructorModal>
      )}
    </div>
  );
}
