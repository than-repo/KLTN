import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { summarizeLessonProgress } from '../../learning/utils/lesson-completion';
import {
  CERTIFICATE_LEARNER_GROUP,
  LearnerCertificationDto,
} from '../dtos/course-certification.dto';
import {
  COURSE_CERTIFICATION_REPOSITORY,
  type CertificationProgressReader,
  type CertificationScope,
  type CertificationSession,
  type CertificateQuizResult,
  type CourseFeedbackInput,
  type ICourseCertificationRepository,
} from '../interfaces/course-certification.repository.interface';

export const REQUIRED_LESSON_PROGRESS = 80;

function bestQuizScore(quiz: CertificateQuizResult): number | null {
  let best: number | null = null;
  for (const { score, maxScore } of quiz.attempts) {
    if (
      score === null ||
      maxScore === null ||
      !Number.isFinite(score) ||
      !Number.isFinite(maxScore) ||
      maxScore <= 0 ||
      score < 0 ||
      score > maxScore
    )
      continue;
    const normalized = (score / maxScore) * 10;
    if (best === null || normalized > best) best = normalized;
  }
  return best;
}

export async function evaluateCourseCertification(
  session: CertificationSession,
): Promise<boolean> {
  const { progressPercentage } = summarizeLessonProgress(
    await session.getLessons(),
  );
  if (progressPercentage < REQUIRED_LESSON_PROGRESS) return false;
  const quizzes = await session.getRequiredQuizzes();
  if (!quizzes.length) return false;

  let total = 0;
  for (const quiz of quizzes) {
    const best = bestQuizScore(quiz);
    if (best === null) return false;
    total += best;
  }
  const averageScore = total / quizzes.length;
  if (averageScore <= 5) return false;

  const level =
    averageScore >= 9 ? 'EXCELLENT' : averageScore >= 8 ? 'GOOD' : 'PASS';
  await session.issue({ averageScore, level }, progressPercentage);
  return true;
}

export async function assertFinalCertificateQuizUnlocked(
  reader: CertificationProgressReader,
  assessmentId: string,
): Promise<void> {
  const outstanding = (await reader.getRequiredQuizzes()).filter(
    (quiz) => bestQuizScore(quiz) === null,
  );
  if (outstanding.length !== 1 || outstanding[0].id !== assessmentId) return;
  const { progressPercentage } = summarizeLessonProgress(
    await reader.getLessons(),
  );
  if (progressPercentage < REQUIRED_LESSON_PROGRESS) {
    throw new ForbiddenException(
      'Complete at least 80% of the course lessons before starting the final certificate quiz.',
    );
  }
}

@Injectable()
export class CourseCertificationService {
  constructor(
    @Inject(COURSE_CERTIFICATION_REPOSITORY)
    private readonly repository: ICourseCertificationRepository,
  ) {}

  async getStatus(scope: CertificationScope): Promise<LearnerCertificationDto> {
    const certificate = await this.repository.findCertificate(scope);
    const status = certificate
      ? certificate.feedbackSubmitted
        ? 'ISSUED'
        : 'FEEDBACK_REQUIRED'
      : 'IN_PROGRESS';
    return plainToInstance(
      LearnerCertificationDto,
      {
        status,
        certificate: certificate?.feedbackSubmitted ? certificate : null,
      },
      { groups: [CERTIFICATE_LEARNER_GROUP], excludeExtraneousValues: true },
    );
  }

  async recheck(scope: CertificationScope): Promise<LearnerCertificationDto> {
    await this.repository.withIssuanceSession(
      scope,
      evaluateCourseCertification,
    );
    return this.getStatus(scope);
  }

  async submitFeedback(
    scope: CertificationScope,
    input: CourseFeedbackInput,
  ): Promise<LearnerCertificationDto> {
    const certificate = await this.repository.findCertificate(scope);
    if (!certificate)
      throw new NotFoundException('Course certificate not found.');
    await this.repository.saveFeedback(certificate.id, input);
    return this.getStatus(scope);
  }
}
