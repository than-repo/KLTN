import { apiRequest } from "@/lib/api/client";

import type {
  CreateSkillPayload,
  Skill,
  SuggestSkillResult,
  SuggestSkillVariables,
} from "../types/instructor-skill";

const courseSkillsCacheTtlMs = 30_000;
const courseSkillsCache = new Map<
  string,
  { accessToken: string; expiresAt: number; request: Promise<Skill[]> }
>();

export function suggestInstructorCourseSkills(
  courseId: string,
  variables: SuggestSkillVariables,
  accessToken: string,
) {
  const { keywords, ...rest } = variables;
  const body: {
    keywords: string[];
    description?: string;
    limit?: number;
  } = { keywords };

  if (rest.description !== undefined && rest.description !== null) {
    body.description = rest.description;
  }

  if (rest.limit !== undefined) {
    body.limit = rest.limit;
  }

  return apiRequest<SuggestSkillResult[]>(
    `/skill/course/${courseId}/suggestions`,
    { accessToken, body, method: "POST" },
  );
}

export async function createInstructorSkill(
  payload: CreateSkillPayload,
  accessToken: string,
) {
  const skill = await apiRequest<Skill>("/skill", {
    accessToken,
    body: payload,
    method: "POST",
  });
  courseSkillsCache.delete(payload.courseId);
  return skill;
}

export function getInstructorCourseSkills(
  courseId: string,
  accessToken: string,
) {
  const now = Date.now();
  for (const [id, entry] of courseSkillsCache) {
    if (entry.expiresAt <= now) courseSkillsCache.delete(id);
  }

  const cached = courseSkillsCache.get(courseId);
  if (cached?.accessToken === accessToken) return cached.request;

  const entry = {
    accessToken,
    expiresAt: Infinity,
    request: fetchInstructorCourseSkills(courseId, accessToken)
      .then((skills) => {
        entry.expiresAt = Date.now() + courseSkillsCacheTtlMs;
        return skills;
      })
      .catch((error: unknown) => {
        if (courseSkillsCache.get(courseId) === entry) {
          courseSkillsCache.delete(courseId);
        }
        throw error;
      }),
  };
  courseSkillsCache.set(courseId, entry);
  return entry.request;
}

async function fetchInstructorCourseSkills(
  courseId: string,
  accessToken: string,
) {
  const take = 50;
  const skills = new Map<string, Skill>();

  for (let page = 0; ; page += 1) {
    const batch = await apiRequest<Skill[]>(
      `/skill/course/${courseId}?page=${page}&take=${take}`,
      { accessToken, method: "GET" },
    );
    const previousSize = skills.size;
    for (const skill of batch) skills.set(skill.id, skill);

    if (batch.length < take) return [...skills.values()];
    if (skills.size === previousSize) {
      throw new Error("Unable to load the next page of skills.");
    }
  }
}

export async function updateInstructorSkill(
  payload: CreateSkillPayload,
  skillId: string,
  accessToken: string,
) {
  const { courseId, ...body } = payload;

  const skill = await apiRequest<Skill>(
    `/skill/course/${courseId}/skill/${skillId}`,
    { accessToken, body, method: "PATCH" },
  );
  courseSkillsCache.delete(courseId);
  return skill;
}

export async function deleteInstructorSkill(
  courseId: string,
  skillId: string,
  accessToken: string,
) {
  await apiRequest<void>(`/skill/course/${courseId}/skill/${skillId}`, {
    accessToken,
    method: "DELETE",
  });
  courseSkillsCache.delete(courseId);
}

export function attachInstructorSkillToLesson(
  courseId: string,
  sectionId: string,
  lessonId: string,
  skillId: string,
  accessToken: string,
) {
  return apiRequest<void>(
    `/skill/course/${courseId}/sections/${sectionId}/lessons/${lessonId}/skills/${skillId}/skill-attachment`,
    { accessToken, method: "POST" },
  );
}

export function detachInstructorSkillFromLesson(
  courseId: string,
  sectionId: string,
  lessonId: string,
  skillId: string,
  accessToken: string,
) {
  return apiRequest<void>(
    `/skill/${skillId}/course/${courseId}/section/${sectionId}/lesson/${lessonId}/skill-detachment`,
    { accessToken, method: "DELETE" },
  );
}
