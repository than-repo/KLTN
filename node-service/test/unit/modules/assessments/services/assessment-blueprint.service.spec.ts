import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type {
  IAssessmentRepository,
  Assessment,
} from 'src/features/assessments/interfaces/assessment.repository.interface';
import type { AssessmentAccessService } from 'src/features/assessments/services/assessment-access.service';
import { AssessmentBlueprintService } from 'src/features/assessments/services/assessment-blueprint.service';

describe('AssessmentBlueprintService', () => {
  const counts = {
    easyQuestionCount: 2,
    mediumQuestionCount: 3,
    hardQuestionCount: 1,
  };
  const repository: jest.Mocked<
    Pick<IAssessmentRepository, 'updateBlueprint'>
  > = { updateBlueprint: jest.fn() };
  const access: jest.Mocked<
    Pick<AssessmentAccessService, 'ensureInstructorCanManageAssessment'>
  > = { ensureInstructorCanManageAssessment: jest.fn() };
  const service = new AssessmentBlueprintService(
    repository as unknown as IAssessmentRepository,
    access as unknown as AssessmentAccessService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('verifies the full assessment scope before allowing changes', async () => {
    access.ensureInstructorCanManageAssessment.mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(
      service.updateBlueprint('teacher', 'course', 'quiz', counts),
    ).rejects.toThrow(ForbiddenException);
    expect(access.ensureInstructorCanManageAssessment).toHaveBeenCalledWith(
      'teacher',
      'course',
      'quiz',
    );
    expect(repository.updateBlueprint).not.toHaveBeenCalled();
  });

  it('rejects an empty quiz without saving', async () => {
    await expect(
      service.updateBlueprint('teacher', 'course', 'quiz', {
        easyQuestionCount: 0,
        mediumQuestionCount: 0,
        hardQuestionCount: 0,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(repository.updateBlueprint).not.toHaveBeenCalled();
  });

  it.each([
    [counts, 6],
    [{ easyQuestionCount: 0, mediumQuestionCount: 0, hardQuestionCount: 1 }, 1],
  ] as const)(
    'saves the total and exposes only blueprint fields for %p',
    async (input, total) => {
      repository.updateBlueprint.mockResolvedValue({
        id: 'quiz',
        courseId: 'course',
        ...input,
        totalPoints: total,
      } as Assessment);
      const result = await service.updateBlueprint(
        'teacher',
        'course',
        'quiz',
        input,
      );
      expect(repository.updateBlueprint).toHaveBeenCalledWith(
        'quiz',
        input,
        total,
      );
      expect(result).toEqual({
        assessmentId: 'quiz',
        ...input,
        questionNumber: total,
      });
    },
  );
});
