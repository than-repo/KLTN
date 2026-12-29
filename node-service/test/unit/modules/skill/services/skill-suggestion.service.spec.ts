import { BadGatewayException, ForbiddenException } from '@nestjs/common';
import { Difficulty } from 'generated/prisma/enums';
import type { CourseAccessService } from 'src/features/courses/services/course-access.service';
import type { SkillRepository } from 'src/features/skill/repositories/skill.repository';
import type { EmbeddingService } from 'src/features/skill/services/embedding.service';
import { SkillSuggestionService } from 'src/features/skill/services/skill-suggestion.service';

const query = { keywords: ['  LINEAR   algebra '], limit: 2 };
const keyword = { id: 'keyword:0', dimensions: 2, embedding: [1, 0] };
const skill = {
  id: 'a',
  courseId: 'course',
  canonicalName: 'Matrices',
  description: null,
  aliases: [],
  embedding: {
    canonicalNameVector: [1, 0],
    descriptionVector: null,
    aliasVectors: [],
  },
  parentId: null,
  level: 0,
  difficulty: Difficulty.EASY,
  isActive: true,
  version: 1,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  deletedAt: null,
};

function setup() {
  const embeddings: jest.Mocked<Pick<EmbeddingService, 'generateEmbeddings'>> =
    { generateEmbeddings: jest.fn().mockResolvedValue([keyword]) };
  const repository: jest.Mocked<Pick<SkillRepository, 'getSkillsByCourseId'>> =
    { getSkillsByCourseId: jest.fn().mockResolvedValue([]) };
  const access: jest.Mocked<
    Pick<CourseAccessService, 'ensureInstructorCanManageCourse'>
  > = { ensureInstructorCanManageCourse: jest.fn() };
  const service = new SkillSuggestionService(
    embeddings as unknown as EmbeddingService,
    repository as unknown as SkillRepository,
    access as unknown as CourseAccessService,
  );
  return { service, access, repository, embeddings };
}

describe('SkillSuggestionService', () => {
  it('checks course permissions before reading skills or sending keywords', async () => {
    const { service, access, repository, embeddings } = setup();
    access.ensureInstructorCanManageCourse.mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(service.suggest(query, 'course', 'teacher')).rejects.toThrow(
      ForbiddenException,
    );
    expect(access.ensureInstructorCanManageCourse).toHaveBeenCalledWith(
      'course',
      'teacher',
    );
    expect(repository.getSkillsByCourseId).not.toHaveBeenCalled();
    expect(embeddings.generateEmbeddings).not.toHaveBeenCalled();
  });

  it('ranks a normalized exact alias ahead of higher semantic scores, breaks ties by ID and limits results', async () => {
    const { service, repository } = setup();
    repository.getSkillsByCourseId.mockResolvedValue([
      { ...skill, id: 'b', canonicalName: 'Vectors' },
      skill,
      {
        ...skill,
        id: 'z',
        canonicalName: 'Systems',
        aliases: ['Linear Algebra'],
        embedding: {
          canonicalNameVector: [0, 1],
          descriptionVector: null,
          aliasVectors: [[0, 1]],
        },
      },
    ]);
    const results = await service.suggest(query, 'course', 'teacher');
    expect(repository.getSkillsByCourseId).toHaveBeenCalledWith('course');
    expect(results.map((result) => result.id)).toEqual(['z', 'a']);
    expect(results[0]).toMatchObject({
      exactMatch: true,
      keywordScore: 1,
      semanticScore: 0,
      score: 0.4,
    });
    expect(results[1]).toMatchObject({
      exactMatch: false,
      semanticScore: 1,
      score: 0.6,
    });
    expect(results[0]).not.toHaveProperty('embedding');
  });

  it('matches query vectors by ID and includes the description in scoring', async () => {
    const { service, repository, embeddings } = setup();
    embeddings.generateEmbeddings.mockResolvedValue([
      { id: 'description', embedding: [0, 1], dimensions: 2 },
      keyword,
    ]);
    repository.getSkillsByCourseId.mockResolvedValue([
      {
        ...skill,
        embedding: { ...skill.embedding, descriptionVector: [0, 1] },
      },
    ]);
    const [result] = await service.suggest(
      { ...query, description: 'Solve systems' },
      'course',
      'teacher',
    );
    expect(result).toMatchObject({
      descriptionScore: 1,
      keywordScore: 0,
      semanticScore: 1,
    });
    expect(result.score).toBeCloseTo(0.7);
  });

  it('skips missing and malformed stored vectors while retaining valid skills', async () => {
    const { service, repository } = setup();
    repository.getSkillsByCourseId.mockResolvedValue([
      { ...skill, id: 'b', embedding: null },
      {
        ...skill,
        id: 'c',
        embedding: { ...skill.embedding, canonicalNameVector: [1] },
      },
      skill,
    ]);
    const results = await service.suggest(query, 'course', 'teacher');
    expect(results.map((result) => result.id)).toEqual(['a']);
  });

  it.each([
    { reason: 'missing', vectors: [keyword] },
    {
      reason: 'inconsistent',
      vectors: [keyword, { id: 'description', dimensions: 1, embedding: [1] }],
    },
  ])('rejects $reason description vectors', async ({ vectors }) => {
    const { service, embeddings } = setup();
    embeddings.generateEmbeddings.mockResolvedValue(vectors);
    await expect(
      service.suggest(
        { ...query, description: 'Solve systems' },
        'course',
        'teacher',
      ),
    ).rejects.toThrow(BadGatewayException);
  });
});
