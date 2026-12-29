import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { Difficulty } from 'generated/prisma/enums';
import type { AssessmentAccessService } from 'src/features/assessments/services/assessment-access.service';
import type { AssessmentQuestionsService } from 'src/features/assessments/services/assessment-questions.service';
import type { CourseAccessService } from 'src/features/courses/services/course-access.service';
import type { CoursesService } from 'src/features/courses/services/courses.service';
import type {
  SkillRepository,
  SkillDetails,
} from 'src/features/skill/repositories/skill.repository';
import type { EmbeddingService } from 'src/features/skill/services/embedding.service';
import { SkillService } from 'src/features/skill/services/skill.service';

const skill = {
  id: 'skill',
  courseId: 'course',
  canonicalName: 'Algebra',
  description: null,
  aliases: ['Equations'],
  embedding: null,
  parentId: null,
  level: 0,
  difficulty: Difficulty.EASY,
  isActive: true,
  version: 4,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  deletedAt: null,
};
const input = {
  courseId: skill.courseId,
  canonicalName: 'Linear algebra',
  aliases: ['Matrices'],
  parentId: skill.id,
};
const nameVector = { id: 'canonicalName', embedding: [1, 0], dimensions: 2 };
const aliasVector = { id: 'alias:0', embedding: [0, 1], dimensions: 2 };
const details = {
  ...skill,
  lessons: [],
  assessmentQuestions: [],
} as unknown as SkillDetails;
const staleWrite = new Prisma.PrismaClientKnownRequestError('Record changed', {
  code: 'P2025',
  clientVersion: 'test',
});

function setup() {
  const repository: jest.Mocked<
    Pick<
      SkillRepository,
      | 'getSkillByName'
      | 'getSkillById'
      | 'getSkillDetails'
      | 'createSkill'
      | 'updateSkill'
      | 'softDeleteSkill'
      | 'detachFromQuestion'
      | 'connectSkillToLesson'
      | 'connectSkillToQuestion'
    >
  > = {
    getSkillByName: jest.fn().mockResolvedValue(null),
    getSkillById: jest.fn().mockResolvedValue(skill),
    getSkillDetails: jest.fn().mockResolvedValue(details),
    createSkill: jest.fn(),
    updateSkill: jest.fn(),
    softDeleteSkill: jest.fn(),
    detachFromQuestion: jest.fn(),
    connectSkillToLesson: jest.fn(),
    connectSkillToQuestion: jest.fn(),
  };
  const embeddings: jest.Mocked<Pick<EmbeddingService, 'generateEmbeddings'>> =
    {
      generateEmbeddings: jest
        .fn()
        .mockResolvedValue([aliasVector, nameVector]),
    };
  const access: jest.Mocked<
    Pick<
      CourseAccessService,
      'ensureInstructorCanManageCourse' | 'ensureInstructorCanManageLesson'
    >
  > = {
    ensureInstructorCanManageCourse: jest.fn(),
    ensureInstructorCanManageLesson: jest.fn(),
  };
  const assessments: jest.Mocked<
    Pick<AssessmentAccessService, 'ensureInstructorCanManageQuestion'>
  > = { ensureInstructorCanManageQuestion: jest.fn() };
  const courses: jest.Mocked<Pick<CoursesService, 'canEditCourse'>> = {
    canEditCourse: jest.fn(),
  };
  const service = new SkillService(
    embeddings as unknown as EmbeddingService,
    repository as unknown as SkillRepository,
    access as unknown as CourseAccessService,
    assessments as unknown as AssessmentAccessService,
    {} as AssessmentQuestionsService,
    courses as unknown as CoursesService,
  );
  return { service, repository, access, embeddings, assessments, courses };
}

describe('SkillService', () => {
  it('checks course ownership before looking up skills or requesting embeddings', async () => {
    const { service, access, repository, embeddings } = setup();
    access.ensureInstructorCanManageCourse.mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(service.createSkill(input, 'other')).rejects.toThrow(
      ForbiddenException,
    );
    expect(access.ensureInstructorCanManageCourse).toHaveBeenCalledWith(
      'course',
      'other',
    );
    expect(repository.getSkillByName).not.toHaveBeenCalled();
    expect(embeddings.generateEmbeddings).not.toHaveBeenCalled();
    expect(repository.createSkill).not.toHaveBeenCalled();
  });

  it('rejects an existing name in the same course', async () => {
    const { service, repository } = setup();
    repository.getSkillByName.mockResolvedValue({
      ...skill,
      canonicalName: input.canonicalName,
    });
    await expect(service.createSkill(input, 'teacher')).rejects.toThrow(
      ConflictException,
    );
    expect(repository.getSkillByName).toHaveBeenCalledWith(
      input.canonicalName,
      input.courseId,
    );
    expect(repository.createSkill).not.toHaveBeenCalled();
  });

  it.each([
    null,
    { ...skill, isActive: false },
    { ...skill, deletedAt: new Date(0) },
  ])('refuses unavailable parents (case %#)', async (parent) => {
    const { service, repository, embeddings } = setup();
    repository.getSkillById.mockResolvedValue(parent);
    await expect(service.createSkill(input, 'teacher')).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.getSkillById).toHaveBeenCalledWith(
      input.parentId,
      input.courseId,
    );
    expect(embeddings.generateEmbeddings).not.toHaveBeenCalled();
    expect(repository.createSkill).not.toHaveBeenCalled();
  });

  it('derives child depth and matches out-of-order embeddings by ID', async () => {
    const { service, repository, embeddings } = setup();
    repository.createSkill.mockResolvedValue({
      ...skill,
      ...input,
      id: 'child',
      level: 1,
    });
    const result = await service.createSkill(input, 'teacher');
    expect(embeddings.generateEmbeddings).toHaveBeenCalledWith([
      { id: 'canonicalName', text: input.canonicalName },
      { id: 'alias:0', text: 'Matrices' },
    ]);
    expect(repository.createSkill).toHaveBeenCalledWith({
      ...input,
      level: 1,
      difficulty: Difficulty.EASY,
      embeddings: {
        canonicalNameVector: [1, 0],
        aliasVectors: [[0, 1]],
        descriptionVector: null,
      },
    });
    expect(result).toMatchObject({ id: 'child', level: 1, parentId: skill.id });
    expect(result).not.toHaveProperty('embedding');
    expect(result).not.toHaveProperty('version');
  });

  it.each([
    { reason: 'missing', vectors: [nameVector] },
    {
      reason: 'inconsistent',
      vectors: [nameVector, { ...aliasVector, embedding: [1], dimensions: 1 }],
    },
  ])('prevents creation with $reason alias vectors', async ({ vectors }) => {
    const { service, repository, embeddings } = setup();
    embeddings.generateEmbeddings.mockResolvedValue(vectors);
    await expect(service.createSkill(input, 'teacher')).rejects.toThrow(
      BadGatewayException,
    );
    expect(repository.createSkill).not.toHaveBeenCalled();
  });

  it('does not allow a normal update to move a skill in the hierarchy', async () => {
    const { service, repository } = setup();
    await expect(
      service.updateSkill(
        { parentId: 'other' },
        skill.id,
        skill.courseId,
        'teacher',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(repository.updateSkill).not.toHaveBeenCalled();
  });

  it('checks the version on a difficulty-only edit without recomputing vectors', async () => {
    const { service, repository, embeddings } = setup();
    repository.updateSkill.mockResolvedValue(null);
    const edit = { difficulty: Difficulty.HARD };
    await expect(
      service.updateSkill(edit, skill.id, skill.courseId, 'teacher'),
    ).rejects.toThrow(ConflictException);
    expect(repository.updateSkill).toHaveBeenCalledWith(
      skill.id,
      skill.courseId,
      skill.version,
      edit,
    );
    expect(embeddings.generateEmbeddings).not.toHaveBeenCalled();
  });

  it('rebuilds vectors for a renamed skill using stored aliases', async () => {
    const { service, repository, embeddings } = setup();
    const edit = { canonicalName: 'New name' };
    repository.updateSkill.mockResolvedValue({ ...skill, ...edit });
    await expect(
      service.updateSkill(edit, skill.id, skill.courseId, 'teacher'),
    ).resolves.toMatchObject(edit);
    expect(embeddings.generateEmbeddings).toHaveBeenCalledWith([
      { id: 'canonicalName', text: edit.canonicalName },
      { id: 'alias:0', text: 'Equations' },
    ]);
    expect(repository.updateSkill).toHaveBeenCalledWith(
      skill.id,
      skill.courseId,
      skill.version,
      {
        ...edit,
        embeddings: {
          canonicalNameVector: [1, 0],
          aliasVectors: [[0, 1]],
          descriptionVector: null,
        },
      },
    );
  });

  it.each(['lessons', 'assessmentQuestions'] as const)(
    'refuses deletion if %s were attached during a concurrent edit',
    async (relation) => {
      const { service, repository } = setup();
      repository.getSkillDetails
        .mockResolvedValueOnce(details)
        .mockResolvedValueOnce({
          ...details,
          version: 5,
          [relation]: [{ id: 'attached' }],
        });
      repository.softDeleteSkill.mockRejectedValueOnce(staleWrite);
      await expect(
        service.softDeleteSkill(skill.id, skill.courseId, 'teacher'),
      ).rejects.toThrow(BadRequestException);
      expect(repository.getSkillDetails).toHaveBeenCalledTimes(2);
      expect(repository.softDeleteSkill).toHaveBeenCalledTimes(1);
    },
  );

  it('retries deletion with the latest version when the skill remains unattached', async () => {
    const { service, repository } = setup();
    repository.getSkillDetails
      .mockResolvedValueOnce(details)
      .mockResolvedValueOnce({ ...details, version: 5 });
    repository.softDeleteSkill
      .mockRejectedValueOnce(staleWrite)
      .mockResolvedValueOnce({ ...skill, isActive: false });
    await service.softDeleteSkill(skill.id, skill.courseId, 'teacher');
    expect(repository.softDeleteSkill.mock.calls).toEqual([
      [skill.id, 4],
      [skill.id, 5],
    ]);
  });

  it('stops after three stale deletes', async () => {
    const { service, repository } = setup();
    repository.softDeleteSkill.mockRejectedValue(staleWrite);
    await expect(
      service.softDeleteSkill(skill.id, skill.courseId, 'teacher'),
    ).rejects.toThrow(ConflictException);
    expect(repository.softDeleteSkill).toHaveBeenCalledTimes(3);
  });

  it('propagates unrelated storage failures without retrying', async () => {
    const { service, repository } = setup();
    const error = new Error('Unavailable');
    repository.softDeleteSkill.mockRejectedValue(error);
    await expect(
      service.softDeleteSkill(skill.id, skill.courseId, 'teacher'),
    ).rejects.toBe(error);
    expect(repository.softDeleteSkill).toHaveBeenCalledTimes(1);
  });

  it('prevents attaching a skill to a locked lesson', async () => {
    const { service, repository, courses, access } = setup();
    courses.canEditCourse.mockResolvedValue(false);
    await expect(
      service.attachSkillToLesson(
        'course',
        'section',
        'lesson',
        skill.id,
        'teacher',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(access.ensureInstructorCanManageLesson).toHaveBeenCalledWith(
      'course',
      'teacher',
      'section',
      'lesson',
    );
    expect(repository.connectSkillToLesson).not.toHaveBeenCalled();
  });

  it('prevents attaching a skill from a different course to a question', async () => {
    const { service, repository } = setup();
    await expect(
      service.attachSkillToQuestion(
        'teacher',
        'other',
        'quiz',
        'question',
        skill.id,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(repository.getSkillById).toHaveBeenCalledWith(skill.id, 'other');
    expect(repository.connectSkillToQuestion).not.toHaveBeenCalled();
  });

  it('requires the repository to preserve at least one skill on a question', async () => {
    const { service, repository, assessments } = setup();
    repository.detachFromQuestion.mockResolvedValue('MINIMUM_SKILLS_REACHED');
    await expect(
      service.detachSkillFromQuestion(
        'teacher',
        'course',
        'quiz',
        'question',
        skill.id,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(assessments.ensureInstructorCanManageQuestion).toHaveBeenCalledWith(
      'teacher',
      'course',
      'quiz',
      'question',
    );
    expect(repository.detachFromQuestion).toHaveBeenCalledWith({
      courseId: 'course',
      assessmentId: 'quiz',
      questionId: 'question',
      skillId: skill.id,
      minimumRemainingSkills: 1,
    });
  });
});
