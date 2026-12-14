import type {
  CertificateQuizResult,
  CertificationSession,
  ICourseCertificationRepository,
} from '../../../../../src/features/assessments/interfaces/course-certification.repository.interface';
import {
  assertFinalCertificateQuizUnlocked,
  CourseCertificationService,
  evaluateCourseCertification,
} from '../../../../../src/features/assessments/services/course-certification.service';

function session(progress: number, quizzes: CertificateQuizResult[] = []) {
  const lessons = Array.from({ length: 100 }, (_, index) => ({
    id: String(index),
    skills: [],
    lastOpenedAt: null,
    completedAt: index < progress ? new Date(0) : null,
  }));
  const checks: jest.Mocked<CertificationSession> = {
    getLessons: jest.fn().mockResolvedValue(lessons),
    getRequiredQuizzes: jest.fn().mockResolvedValue(quizzes),
    issue: jest.fn().mockResolvedValue(undefined),
  };
  return checks;
}

function quiz(
  id: string,
  score: number,
  maxScore: number,
): CertificateQuizResult {
  return { id, attempts: [{ score, maxScore }] };
}

describe('Course certification eligibility', () => {
  it('checks lesson progress before reading scores', async () => {
    const checks = session(79);
    await expect(evaluateCourseCertification(checks)).resolves.toBe(false);
    expect(checks.getRequiredQuizzes).not.toHaveBeenCalled();
    expect(checks.issue).not.toHaveBeenCalled();
  });

  it('accepts exactly 80% and averages the best normalized attempt per quiz', async () => {
    const checks = session(80, [
      {
        id: 'quiz-1',
        attempts: [
          { score: 2, maxScore: 4 },
          { score: 4, maxScore: 4 },
        ],
      },
      quiz('quiz-2', 16, 20),
    ]);
    await expect(evaluateCourseCertification(checks)).resolves.toBe(true);
    expect(checks.issue).toHaveBeenCalledWith(
      { averageScore: 9, level: 'EXCELLENT' },
      80,
    );
  });

  it.each([
    [49, undefined],
    [50, undefined],
    [51, 'PASS'],
    [79, 'PASS'],
    [80, 'GOOD'],
    [89, 'GOOD'],
    [90, 'EXCELLENT'],
  ])('applies the certificate boundary at %d%%', async (score, level) => {
    const checks = session(100, [quiz('quiz', score, 100)]);
    await evaluateCourseCertification(checks);
    if (level)
      expect(checks.issue).toHaveBeenCalledWith(
        { averageScore: score / 10, level },
        100,
      );
    else expect(checks.issue).not.toHaveBeenCalled();
  });

  it('requires a finalized score on every required quiz', async () => {
    const checks = session(100, [
      quiz('quiz-1', 10, 10),
      { id: 'quiz-2', attempts: [] },
    ]);
    await evaluateCourseCertification(checks);
    expect(checks.issue).not.toHaveBeenCalled();
    await expect(
      assertFinalCertificateQuizUnlocked(
        session(79, [quiz('quiz-1', 10, 10), { id: 'quiz-2', attempts: [] }]),
        'quiz-2',
      ),
    ).rejects.toThrow('Complete at least 80%');
  });

  it('requires at least one certificate quiz', async () => {
    const checks = session(100);
    await evaluateCourseCertification(checks);
    expect(checks.issue).not.toHaveBeenCalled();
  });
});

describe('Certificate feedback gate', () => {
  const scope = { learnerId: 'learner', courseId: 'course' };
  const certificate = {
    id: 'certificate',
    learnerName: 'Learner',
    courseTitle: 'Course',
    level: 'GOOD' as const,
    averageScore: 8.5,
    issuedAt: new Date(),
    feedbackSubmitted: false,
  };

  const createRepository = (): jest.Mocked<ICourseCertificationRepository> => ({
    findCertificate: jest.fn().mockResolvedValue(certificate),
    withIssuanceSession: jest.fn(),
    saveFeedback: jest.fn().mockResolvedValue(true),
  });

  it('withholds certificate data until feedback has been saved', async () => {
    const repository = createRepository();
    const service = new CourseCertificationService(repository);
    await expect(service.getStatus(scope)).resolves.toEqual({
      status: 'FEEDBACK_REQUIRED',
      certificate: null,
    });

    repository.findCertificate
      .mockResolvedValueOnce(certificate)
      .mockResolvedValueOnce({
        ...certificate,
        feedbackSubmitted: true,
      });
    await expect(
      service.submitFeedback(scope, { rating: 4 }),
    ).resolves.toMatchObject({
      status: 'ISSUED',
      certificate: { id: certificate.id, level: 'GOOD' },
    });
    expect(repository.findCertificate).toHaveBeenCalledWith(scope);
    expect(repository.saveFeedback).toHaveBeenCalledWith(scope, {
      rating: 4,
    });
  });

  it('does not allow feedback without a certificate in the learner’s scope', async () => {
    const repository = createRepository();
    repository.findCertificate.mockResolvedValue(null);
    await expect(
      new CourseCertificationService(repository).submitFeedback(scope, {
        rating: 5,
      }),
    ).rejects.toThrow('Course certificate not found');
    expect(repository.saveFeedback).not.toHaveBeenCalled();
  });
});
